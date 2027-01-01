BEGIN;
SET LOCAL ROLE lab_reader;
SET LOCAL hnsw.iterative_scan='relaxed_order';
SET LOCAL hnsw.ef_search=40;
SET LOCAL enable_seqscan=off;
SET LOCAL enable_bitmapscan=off;
DO $$
BEGIN
 IF EXISTS(SELECT FROM memories) THEN RAISE EXCEPTION 'missing context leaked rows'; END IF;
END $$;
SELECT set_config('app.user_id',md5('0')::uuid::text,true);
-- HNSW path probe only. On small fixtures a user B-tree plus a sort can
-- otherwise win. Keep the explicit plan assertion and reset at ROLLBACK.
SET LOCAL enable_sort=off;
SET LOCAL jit=off;
SELECT 'HNSW path benchmark (planner settings local to this transaction)';
EXPLAIN (COSTS OFF) SELECT id FROM memories WHERE user_id=md5('0')::uuid
 ORDER BY embedding <=> array_fill(1::real,ARRAY[1024])::vector LIMIT 5;
DO $$
DECLARE
 uid uuid;
 q vector(1024);
 t timestamptz;
 n integer;
 own boolean;
 times double precision[] := '{}';
 p95 double precision;
BEGIN
 FOR i IN 1..110 LOOP
  uid := md5((i%10)::text)::uuid;
  PERFORM set_config('app.user_id',uid::text,true);
  IF (SELECT count(*) FROM users)<>1 OR EXISTS(SELECT FROM users WHERE id<>uid)
   THEN RAISE EXCEPTION 'user isolation'; END IF;
  IF EXISTS(SELECT FROM memories WHERE user_id=md5(((i+1)%10)::text)::uuid)
   THEN RAISE EXCEPTION 'memory isolation'; END IF;
  q := ARRAY(SELECT (random()*2-1)::real FROM generate_series(1,1024))::vector;
  t := clock_timestamp();
  SELECT count(*),bool_and(user_id=uid) INTO n,own FROM
    (SELECT user_id FROM memories WHERE user_id=uid ORDER BY embedding <=> q LIMIT 5) hits;
  IF i>10 THEN times:=array_append(times,1000*extract(epoch FROM clock_timestamp()-t)::float8); END IF;
  IF n<>5 OR own IS NOT TRUE THEN RAISE EXCEPTION 'invalid Top5'; END IF;
 END LOOP;
 SELECT percentile_cont(0.95) WITHIN GROUP(ORDER BY x) INTO p95 FROM unnest(times) x;
 RAISE NOTICE 'Top5 P95 ms = %',p95;
 IF p95>50 THEN RAISE EXCEPTION 'latency over budget'; END IF;
END $$;
ROLLBACK;
