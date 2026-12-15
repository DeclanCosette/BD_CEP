import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';

export type QuestionStatus = 'published' | 'pending' | 'rejected' | 'archived';
export type QaFilter = 'all' | 'unsolved' | 'solved';

export interface QaAuthor {
  id: string;
  name: string;
  dept: string;
  avatarUrl: string | null;
}

export interface QaStats {
  totalQuestions: number;
  solvedCount: number;
  solveRate: number;
  avgFirstAnswerMinutes: number | null;
}

export interface QuestionSummary {
  id: string;
  title: string;
  excerpt: string;
  status: QuestionStatus;
  solved: boolean;
  tags: string[];
  author: QaAuthor;
  answerCount: number;
  viewCount: number;
  createdAt: string;
  lastAnsweredAt: string | null;
  acceptedAt: string | null;
  canEdit: boolean;
  canDelete: boolean;
}

export interface SimilarQuestion {
  id: string;
  title: string;
  excerpt?: string;
  solved?: boolean;
  answerCount: number;
  similarity?: number;
}

export interface QuestionDetail extends QuestionSummary {
  body: string;
  acceptedAnswerId: string | null;
  canAccept: boolean;
  reviewedAt: string | null;
  rejectReason: string | null;
  similar: SimilarQuestion[];
}

export interface Answer {
  id: string;
  questionId: string;
  body: string;
  author: QaAuthor;
  voteCount: number;
  accepted: boolean;
  votedByMe: boolean;
  canAccept: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuestionListResponse extends Paginated<QuestionSummary> {
  stats?: QaStats;
}

export type AnswerListResponse = Paginated<Answer>;

export interface VoteResult {
  answerId: string;
  voted: boolean;
  voteCount: number;
}

export interface AcceptResult {
  questionId: string;
  answerId: string;
  solved: boolean;
  acceptedAnswerId: string | null;
  acceptedAt: string | null;
  pointsAwarded: number;
}

export interface CreateQuestionInput {
  title: string;
  body: string;
  tags: string[];
}

export function listQuestions(params: {
  filter: QaFilter;
  tag?: string;
  authorId?: 'me';
  cursor?: string;
  limit?: number;
}): Promise<QuestionListResponse> {
  return api<QuestionListResponse>('/qa/questions', {
    query: {
      filter: params.filter,
      tag: params.tag,
      authorId: params.authorId,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
}

export function getQuestion(id: string): Promise<QuestionDetail> {
  return api<QuestionDetail>(`/qa/questions/${id}`);
}

export function listAnswers(id: string, cursor?: string, limit = 20): Promise<AnswerListResponse> {
  return api<AnswerListResponse>(`/qa/questions/${id}/answers`, {
    query: { cursor, limit },
  });
}

export function createQuestion(input: CreateQuestionInput): Promise<QuestionDetail> {
  return api<QuestionDetail>('/qa/questions', { method: 'POST', body: input });
}

export function suggestSimilar(title: string, tags: string[]): Promise<{ items: SimilarQuestion[] }> {
  return api<{ items: SimilarQuestion[] }>('/qa/questions/similar', {
    query: { title, tags: tags.join(',') },
  });
}

export function createAnswer(questionId: string, body: string): Promise<Answer> {
  return api<Answer>(`/qa/questions/${questionId}/answers`, { method: 'POST', body: { body } });
}

export function voteAnswer(answerId: string): Promise<VoteResult> {
  return api<VoteResult>(`/qa/answers/${answerId}/vote`, { method: 'POST', body: {} });
}

export function unvoteAnswer(answerId: string): Promise<void> {
  return api<void>(`/qa/answers/${answerId}/vote`, { method: 'DELETE' });
}

export function acceptAnswer(answerId: string): Promise<AcceptResult> {
  return api<AcceptResult>(`/qa/answers/${answerId}/accept`, { method: 'POST', body: {} });
}

export function deleteQuestion(id: string): Promise<void> {
  return api<void>(`/qa/questions/${id}`, { method: 'DELETE' });
}

export function deleteAnswer(id: string): Promise<void> {
  return api<void>(`/qa/answers/${id}`, { method: 'DELETE' });
}
