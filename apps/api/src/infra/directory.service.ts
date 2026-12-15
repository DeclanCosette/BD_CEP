import { Injectable } from '@nestjs/common';
import { permissionsForRole, type Permission, type Role, type UserSummary } from '@bd/shared';
import { PrismaService } from './prisma.service';

/** 组织/用户目录：跨模块只通过本服务取用户信息，禁止业务模块直接查 users 表。 */
@Injectable()
export class DirectoryService {
  constructor(private readonly prisma: PrismaService) {}

  async usersByIds(ids: string[]): Promise<Map<string, UserSummary>> {
    const unique = [...new Set(ids.filter(Boolean))];
    if (unique.length === 0) return new Map();
    const [users, departments] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: unique }, deletedAt: null } }),
      this.prisma.department.findMany(),
    ]);
    const deptMap = new Map(departments.map((d) => [d.id, d.name]));
    return new Map(
      users.map((u) => [
        u.id,
        {
          id: u.id,
          name: u.name,
          deptId: u.deptId,
          deptName: u.deptId ? deptMap.get(u.deptId) ?? null : null,
          title: u.title,
          avatarKey: u.avatarKey,
        },
      ]),
    );
  }

  async userSummary(id: string): Promise<UserSummary | null> {
    return (await this.usersByIds([id])).get(id) ?? null;
  }

  /** `:deptScopeIds` = 本部门 + 全部祖先部门（03/09/16/18 共用谓词）。 */
  async deptScopeIds(userId: string): Promise<string[]> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.deptId) return [];
    const result: string[] = [];
    let current: string | null = user.deptId;
    const guard = new Set<string>();
    while (current && !guard.has(current)) {
      guard.add(current);
      result.push(current);
      const dept: { parentId: string | null } | null = await this.prisma.department.findUnique({
        where: { id: current },
        select: { parentId: true },
      });
      current = dept?.parentId ?? null;
    }
    return result;
  }

  async permissionsFor(userId: string): Promise<Permission[]> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    const base = permissionsForRole((user?.role ?? 'employee') as Role);
    const extra = await this.prisma.userPermission.findMany({
      where: { userId },
      select: { permission: true },
    });
    const merged = new Set<string>([...base, ...extra.map((e) => e.permission)]);
    return [...merged] as Permission[];
  }

  async findOrCreateWecomUser(input: {
    wecomUserId: string;
    name: string;
    deptId?: string | null;
    title?: string | null;
    employeeNo?: string | null;
    hireDate?: Date | null;
  }): Promise<{ id: string; role: string; status: string }> {
    const existing = await this.prisma.user.findUnique({ where: { wecomUserId: input.wecomUserId } });
    if (existing) {
      const updated = await this.prisma.user.update({
        where: { id: existing.id },
        data: {
          name: input.name,
          deptId: input.deptId ?? existing.deptId,
          title: input.title ?? existing.title,
          employeeNo: input.employeeNo ?? existing.employeeNo,
          hireDate: input.hireDate ?? existing.hireDate,
          lastLoginAt: new Date(),
        },
      });
      return { id: updated.id, role: updated.role, status: updated.status };
    }
    const created = await this.prisma.user.create({
      data: {
        wecomUserId: input.wecomUserId,
        name: input.name,
        deptId: input.deptId ?? null,
        title: input.title ?? null,
        employeeNo: input.employeeNo ?? null,
        hireDate: input.hireDate ?? null,
        role: 'employee',
        status: 'active',
        lastLoginAt: new Date(),
      },
    });
    return { id: created.id, role: created.role, status: created.status };
  }
}
