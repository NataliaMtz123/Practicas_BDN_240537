#!/usr/bin/env bash
set -Eeuo pipefail

# Prueba sintética en red Docker interna, sin conectar a la U2 ni a la U3.
APP_IMAGE="${APP_IMAGE:-ecommerce-u3-u3-api:latest}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)-$$"
PREFIX="u3-audit-replay-test-${STAMP}"
NETWORK="${PREFIX}-net"
LOGS_VOLUME="${PREFIX}-logs"
APP="${PREFIX}-app"
POSTGRES="${PREFIX}-pg"
MONGO="${PREFIX}-mongo"
EVENT_ID="ce9de074-46c6-4aef-b199-0a137e55248b"
REQUEST_ID="0b538ec9-7e6e-4c44-9772-243e2d5d68b8"
SENTINEL="SYNTHETIC_ONLY_DO_NOT_LOG_8f7c"

cleanup() {
  docker rm -f "$APP" "$POSTGRES" "$MONGO" >/dev/null 2>&1 || true
  docker volume rm "$LOGS_VOLUME" >/dev/null 2>&1 || true
  docker network rm "$NETWORK" >/dev/null 2>&1 || true
}
trap cleanup EXIT

for image in "$APP_IMAGE" postgres:16-alpine mongo:7.0; do
  docker image inspect "$image" >/dev/null
done

docker network create --internal "$NETWORK" >/dev/null
docker volume create "$LOGS_VOLUME" >/dev/null

PRODUCER='const fs=require("node:fs"); const {recordSqlEvent,recordMongoEvent}=require("./src/audit/service"); const marker="/app/logs/.synthetic-audit-generated"; (async()=>{ if(!fs.existsSync(marker)){ const e={eventId:"ce9de074-46c6-4aef-b199-0a137e55248b",requestId:"0b538ec9-7e6e-4c44-9772-243e2d5d68b8",actorId:987654321,actorRole:"buyer",actorEmail:"synthetic-u3-replay@example.invalid",ip:"127.0.0.1",resource:"synthetic_replay_test",collection:"synthetic_replay_test",recordId:"synthetic-record-1",operation:"CREATE",outcome:"ERROR",status:"error",httpStatus:503,method:"POST",endpoint:"/isolated-test/synthetic",description:"Fallo sintético aislado de disponibilidad MongoDB",after:{label:"synthetic",password:"SYNTHETIC_ONLY_DO_NOT_LOG_8f7c",authorization:"Bearer SYNTHETIC_ONLY_DO_NOT_LOG_8f7c"}}; await recordSqlEvent({...e,engine:"api"}); await recordMongoEvent(e); fs.writeFileSync(marker,"generated-once\n",{mode:0o600}); console.log("synthetic events created by audit service"); } else { console.log("restart preserved volume; no event regenerated"); } setInterval(()=>{},60000); })().catch(()=>{console.error("synthetic event generation failed");process.exit(1)});'

docker run -d --name "$APP" --network "$NETWORK" \
  --mount "type=volume,src=$LOGS_VOLUME,dst=/app/logs" \
  -e NODE_ENV=production -e AUDIT_ENABLED=true \
  -e JWT_SECRET='synthetic-test-secret-not-a-credential-012345678901234567890123456789' \
  -e DATABASE_URL='postgres://synthetic:synthetic@127.0.0.1:1/synthetic' \
  -e MONGO_URI='mongodb://mongo-replay:27017' -e MONGO_DB=u3_audit_replay_test \
  "$APP_IMAGE" node -e "$PRODUCER" >/dev/null
sleep 2
docker logs "$APP" >&2 || true
docker exec "$APP" sh -c 'id; ls -la /app/logs' >&2

verify_pending() {
  docker exec -e EXPECTED_EVENT_ID="$EVENT_ID" -e EXPECTED_REQUEST_ID="$REQUEST_ID" -e SENTINEL="$SENTINEL" "$APP" node -e '
    const fs=require("node:fs");
    const parse=(f)=>fs.readFileSync(f,"utf8").trim().split("\n").filter(Boolean).map(JSON.parse);
    const sql=parse("/app/logs/audit-sql-fallback.jsonl"), mongo=parse("/app/logs/audit-mongo-fallback.jsonl");
    const a=sql[0], b=mongo[0], raw=JSON.stringify({a,b});
    const redacted=!raw.includes(process.env.SENTINEL)&&a.after_state.password==="***"&&b.new_data.password==="***"&&b.new_data.authorization==="***";
    const ok=sql.length===1&&mongo.length===1&&a.event_id===process.env.EXPECTED_EVENT_ID&&b._id===process.env.EXPECTED_EVENT_ID&&a.request_id===process.env.EXPECTED_REQUEST_ID&&b.request_id===process.env.EXPECTED_REQUEST_ID&&redacted;
    console.log(JSON.stringify({sql_pending:sql.length,mongo_pending:mongo.length,shared_event_id:a.event_id===b._id,shared_request_id:a.request_id===b.request_id,redacted})); if(!ok)process.exit(1);
  '
}

verify_pending
docker restart "$APP" >/dev/null
sleep 2
verify_pending

docker run -d --name "$POSTGRES" --network "$NETWORK" --network-alias pg-replay \
  -e POSTGRES_USER=synthetic -e POSTGRES_PASSWORD=synthetic -e POSTGRES_DB=synthetic \
  postgres:16-alpine >/dev/null
docker run -d --name "$MONGO" --network "$NETWORK" --network-alias mongo-replay \
  mongo:7.0 --bind_ip_all >/dev/null

for _ in $(seq 1 40); do
  PG_OK=0; MONGO_OK=0
  docker exec "$POSTGRES" pg_isready -U synthetic -d synthetic >/dev/null 2>&1 && PG_OK=1 || true
  docker exec "$MONGO" mongosh --quiet --eval 'db.adminCommand({ping:1}).ok' 2>/dev/null | grep -q '^1$' && MONGO_OK=1 || true
  if [ "$PG_OK" = 1 ] && [ "$MONGO_OK" = 1 ]; then break; fi
  sleep 1
done
docker exec "$POSTGRES" pg_isready -U synthetic -d synthetic >/dev/null
docker exec "$MONGO" mongosh --quiet --eval 'if(db.adminCommand({ping:1}).ok!==1) quit(1)'

docker exec "$POSTGRES" psql -v ON_ERROR_STOP=1 -U synthetic -d synthetic -c "CREATE TABLE tb_logs (event_id uuid PRIMARY KEY, table_name text, operation text, db_users text, description text, operation_status boolean, request_id uuid, job_id uuid, actor_id bigint, actor_role text, occurred_at timestamptz, ip inet, engine text, resource text, record_id text, method text, endpoint text, before_state jsonb, after_state jsonb, outcome text, http_status integer, source text, duration_ms integer);" >/dev/null

set +e
FIRST_OUTPUT="$(docker exec -e DATABASE_URL='postgres://synthetic:synthetic@pg-replay:5432/synthetic' "$APP" npm run audit:replay 2>/dev/null)"
FIRST_RC=$?
set -e
FIRST_REPLAY="$(printf '%s\n' "$FIRST_OUTPUT" | sed -n '/^{/,$p')"
printf '%s\n' "$FIRST_REPLAY"
test "$FIRST_RC" = 0
printf '%s\n' "$FIRST_REPLAY" | grep -q '"status": "complete"'
printf '%s\n' "$FIRST_REPLAY" | grep -q '"events": 1'
docker exec -e EXPECTED_EVENT_ID="$EVENT_ID" -e EXPECTED_REQUEST_ID="$REQUEST_ID" -e SENTINEL="$SENTINEL" "$MONGO" mongosh --quiet 'mongodb://mongo-replay:27017/u3_audit_replay_test' --eval '
  const d=db.col_logs.findOne({_id:process.env.EXPECTED_EVENT_ID}); const n=db.col_logs.countDocuments({_id:process.env.EXPECTED_EVENT_ID});
  const safe=d&&d.request_id===process.env.EXPECTED_REQUEST_ID&&d.new_data.password==="***"&&d.new_data.authorization==="***"&&!JSON.stringify(d).includes(process.env.SENTINEL);
  print(JSON.stringify({mongo_documents:n,request_id_preserved:!!d&&d.request_id===process.env.EXPECTED_REQUEST_ID,sensitive_fields_redacted:!!safe})); if(n!==1||!safe)quit(1);
'

SQL_CHECK="$(docker exec "$POSTGRES" psql -At -U synthetic -d synthetic -c "SELECT count(*), count(DISTINCT event_id), min(event_id::text), min(request_id::text) FROM tb_logs WHERE event_id='$EVENT_ID' AND request_id='$REQUEST_ID';")"
test "$SQL_CHECK" = "1|1|$EVENT_ID|$REQUEST_ID"
printf 'sql_event_count_and_correlation=%s\n' "$SQL_CHECK"

set +e
SECOND_OUTPUT="$(docker exec -e DATABASE_URL='postgres://synthetic:synthetic@pg-replay:5432/synthetic' "$APP" npm run audit:replay 2>/dev/null)"
SECOND_RC=$?
set -e
SECOND_REPLAY="$(printf '%s\n' "$SECOND_OUTPUT" | sed -n '/^{/,$p')"
printf '%s\n' "$SECOND_REPLAY"
test "$SECOND_RC" = 0
printf '%s\n' "$SECOND_REPLAY" | grep -q '"status": "complete"'
printf '%s\n' "$SECOND_REPLAY" | grep -q '"events": 0'
SQL_FINAL="$(docker exec "$POSTGRES" psql -At -U synthetic -d synthetic -c "SELECT count(*) FROM tb_logs WHERE event_id='$EVENT_ID';")"
MONGO_FINAL="$(docker exec "$MONGO" mongosh --quiet 'mongodb://mongo-replay:27017/u3_audit_replay_test' --eval "db.col_logs.countDocuments({_id:'$EVENT_ID'})")"
ARCHIVED="$(docker exec "$APP" find /app/logs/replayed -maxdepth 1 -type f -name '*.done' | wc -l | tr -d ' ')"
test "$SQL_FINAL" = 1 && test "$MONGO_FINAL" = 1 && test "$ARCHIVED" = 2
printf 'idempotent_repeat=true sql_count=%s mongo_count=%s archived_batches=%s\n' "$SQL_FINAL" "$MONGO_FINAL" "$ARCHIVED"
printf 'result=PASS isolated_network=true u2_untouched=true synthetic_only=true\n'
