SET maintenance_work_mem='512MB';
SELECT setseed(0.27);
INSERT INTO users(id,nickname) SELECT md5(i::text)::uuid,'fixture' FROM generate_series(0,9) i;
DROP INDEX memory_cosine;
INSERT INTO memories(user_id,type,content,importance,sensitivity,embedding)
SELECT md5((i%10)::text)::uuid,'event','fixture',0.5,1,
 ARRAY(SELECT (random()*2-1)::real FROM generate_series(1,1024) j WHERE i>0)::vector
FROM generate_series(1,:rows) i;
CREATE INDEX memory_cosine ON memories USING hnsw(embedding vector_cosine_ops)
 WITH (m=16,ef_construction=64);
ANALYZE memories;
CREATE ROLE lab_reader NOLOGIN;
GRANT SELECT ON users, memories TO lab_reader;
