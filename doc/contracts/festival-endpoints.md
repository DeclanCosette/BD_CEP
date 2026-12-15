# festival endpoints (from openapi.yaml)
DELETE /festival/blessings/{id}  [festival_deleteBlessing]
GET /festival/{id}/blessings  [festival_listBlessings]
GET /festival/current  [festival_getCurrent]
PATCH /admin/festivals/{id}  [festival_update]
POST /festival/{id}/blessings  [festival_createBlessing]
POST /festival/{id}/claim  [festival_claim]
