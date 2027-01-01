BEGIN;
INSERT INTO conversations (user_id,id) VALUES (md5('0')::uuid,md5('chat')::uuid);
INSERT INTO messages (user_id,conversation_id,role,content)
 VALUES(md5('0')::uuid,md5('chat')::uuid,'user','synthetic');
DO $$
BEGIN
 BEGIN
  INSERT INTO messages(user_id,conversation_id,role,content)
   VALUES(md5('1')::uuid,md5('chat')::uuid,'assistant','synthetic');
  RAISE EXCEPTION 'cross-owner message accepted';
 EXCEPTION WHEN foreign_key_violation THEN NULL;
 END;
 INSERT INTO consents(user_id,type) VALUES(md5('0')::uuid,'emotion');
 BEGIN
  INSERT INTO consents(user_id,type) VALUES(md5('0')::uuid,'emotion');
  RAISE EXCEPTION 'duplicate consent';
 EXCEPTION WHEN unique_violation THEN NULL;
 END;
 UPDATE consents SET revoked_at=now() WHERE user_id=md5('0')::uuid;
 INSERT INTO consents(user_id,type) VALUES(md5('0')::uuid,'emotion');
END $$;
GRANT INSERT ON memories TO lab_reader;
SET LOCAL ROLE lab_reader;
SELECT set_config('app.user_id',md5('0')::uuid::text,true);
DO $$
BEGIN
 BEGIN
  INSERT INTO memories(user_id,type,content,importance,sensitivity,embedding)
   VALUES(md5('1')::uuid,'event','fixture',0.5,1,array_fill(1::real,ARRAY[1024])::vector);
  RAISE EXCEPTION 'cross-owner write accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 INSERT INTO memories(user_id,type,content,importance,sensitivity,embedding)
  VALUES(md5('0')::uuid,'event','fixture',0.5,1,array_fill(1::real,ARRAY[1024])::vector);
END $$;
ROLLBACK;
