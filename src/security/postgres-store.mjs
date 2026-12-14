// Injected pool only; no connection, migration or environment variable is created here.

function storeAssert(ok,message){if(!ok)throw Error(message)}

function createPostgresSecurityStore(pool){
 storeAssert(pool&&typeof pool.connect==="function","A dedicated host PostgreSQL pool is required");
 const namespaces=new Set(["enrollment","browser_proof","code","family","access","refresh","approval","approval_index","idempotency"]);
 const keyValid=(space,key)=>namespaces.has(space)&&typeof key==="string"&&(space==="enrollment"?/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(key):/^[A-Za-z0-9_-]{43}$/.test(key));
 function serialize(value){const json=JSON.stringify(value);storeAssert(typeof json==="string"&&json.length<=1048576,"Invalid security record");return json}
 return Object.freeze({async transaction(work){
  const client=await pool.connect();
  let began=false,discard;
  try{
   // Row locks see committed token rotation/revocation state. Unique keys arbitrate
   // absent-row races. Host business services must reuse this exact transaction.
   await client.query("BEGIN ISOLATION LEVEL READ COMMITTED");began=true;
   const tx=Object.freeze({context:client,
    async get(space,key){
     storeAssert(keyValid(space,key),"Invalid security record key");
     const result=await client.query("SELECT payload FROM hmd_connector_security_records WHERE namespace = $1 AND record_key = $2 FOR UPDATE",[space,key]);
     storeAssert(result.rows.length<=1,"Invalid security record cardinality");
     return result.rows[0]?.payload??null;
    },
    async insert(space,key,value){
     storeAssert(keyValid(space,key),"Invalid security record key");
     const r=await client.query("INSERT INTO hmd_connector_security_records (namespace, record_key, payload) VALUES ($1, $2, $3::jsonb)",[space,key,serialize(value)]);
     storeAssert(r.rowCount===1,"Security insert did not write one record");
    },
    async replace(space,key,value){
     storeAssert(keyValid(space,key),"Invalid security record key");
     const r=await client.query("UPDATE hmd_connector_security_records SET payload = $3::jsonb, updated_at = clock_timestamp() WHERE namespace = $1 AND record_key = $2",[space,key,serialize(value)]);
     storeAssert(r.rowCount===1,"Security update did not write one record");
    },
    async audit(event){
     const r=await client.query("INSERT INTO hmd_connector_security_audit (event_payload) VALUES ($1::jsonb)",[serialize(event)]);
     storeAssert(r.rowCount===1,"Security audit did not write one record");
    }
   });
   const result=await work(tx);
   await client.query("COMMIT");began=false;return result;
  }catch(error){
   // A lost commit response can be ambiguous. Never automatically retry a
   // business write; the caller reconciles its idempotency key on a new request.
   if(began){try{await client.query("ROLLBACK")}catch(rollbackError){discard=rollbackError instanceof Error?rollbackError:new Error("Rollback failed")}}
   else discard=error instanceof Error?error:new Error("Transaction startup failed");
   throw error;
  }finally{client.release(discard)}
 }});
}

export { createPostgresSecurityStore };
