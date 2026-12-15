# auth endpoints (from openapi.yaml)
GET /auth/sessions  [auth_listSessions]
GET /me  [auth_getMe]
POST /auth/logout  [auth_logout]
POST /auth/refresh  [auth_refresh]
POST /auth/sessions/{id}/revoke  [auth_revokeSession]
POST /auth/sessions/revoke-all  [auth_revokeAllSessions]
POST /auth/wecom/authorize  [auth_startWecomAuthorize]
POST /auth/wecom/exchange  [auth_exchangeWecomCode]
