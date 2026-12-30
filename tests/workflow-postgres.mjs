// Disposable in-memory PostgreSQL only. No URL, credentials or production connection.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createPostgresSecurityStore} from "../src/security/postgres-store.mjs";
import {proposals} from "../scripts/isolated-workflows.mjs";
import {exercise} from "./helpers/workflow-cases.mjs";

const ddl=readFileSync(new URL("../schema/security-store.sql",import.meta.url),"utf8");
const setup=`
  CREATE TABLE synthetic_records(
    company_id int NOT NULL, id int NOT NULL, source jsonb NOT NULL,
    writes int NOT NULL DEFAULT 0, PRIMARY KEY(company_id,id)
  );
  CREATE TABLE synthetic_grants(
    company_id int NOT NULL, employee text NOT NULL, operation text NOT NULL,
    permission text NOT NULL, role text NOT NULL,
    PRIMARY KEY(company_id,employee,operation,role)
  );
  CREATE TABLE synthetic_receipts(
    receipt bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id int NOT NULL, operation text NOT NULL, employee text NOT NULL,
    record_id int NOT NULL, revision bigint NOT NULL,
    UNIQUE(company_id,record_id,revision)
  );`;
const reset=`TRUNCATE synthetic_records,synthetic_grants,synthetic_receipts,
  hmd_connector_security_records,hmd_connector_security_audit;`;

async function fixture(db,p) {
  await db.exec(reset);
  await db.query("INSERT INTO synthetic_records VALUES (8,1,'{}',0)");
  await db.query(`INSERT INTO synthetic_grants VALUES
    (7,'worker',$1,$2,'request'),(7,'admin',$1,$2,'review')`,[p.id,p.permission]);
  const client={query:async(sql,args=[])=>{
    const result=await db.query(sql,args);
    return {rows:result.rows,rowCount:result.affectedRows};
  },release(){}};
  const security=createPostgresSecurityStore({connect:async()=>client});
  const read=async(tx,company,id)=>{
    const {rows}=await tx.query("SELECT source FROM synthetic_records WHERE company_id=$1 AND id=$2 FOR UPDATE",[company,id]);
    return rows[0]?.source;
  };
  const allowed=async(tx,employee,company,op,id,role)=>{
    const {rows}=await tx.query(`SELECT 1 FROM synthetic_grants g JOIN synthetic_records r USING(company_id)
      WHERE g.company_id=$1 AND g.employee=$2 AND g.operation=$3 AND g.permission=$4 AND r.id=$5 AND g.role=$6
      FOR SHARE OF g`,[company,employee,op.id,op.permission,id,role]);
    return rows.length===1;
  };
  let tail=Promise.resolve();
  return {
    // One database session. Concurrent retries here exercise serialized replay only.
    transaction(fn){
      const run=tail.then(()=>security.transaction(async tx=>{
        const row=await read(tx.context,7,1);
        const original=JSON.stringify(row);
        const context={db:tx.context,record:row};
        const value=await fn({...tx,context});
        // Only test setup and revision changes edit the fixture directly.
        if(JSON.stringify(context.record)!==original){
          await tx.context.query(`INSERT INTO synthetic_records VALUES(7,1,$1::jsonb,0)
            ON CONFLICT(company_id,id) DO UPDATE SET source=excluded.source`,[JSON.stringify(context.record)]);
        }
        return value;
      }));
      tail=run.catch(()=>{});
      return run;
    },
    host(_proposal,evidence,state){
      return {
        authorize:async(ctx,...args)=>state().grant&&allowed(ctx.db,...args,"request"),
        canReview:async(ctx,...args)=>state().review&&allowed(ctx.db,...args,"review"),
        lock:async(ctx,c,op,id)=>({record:await read(ctx.db,c,id),evidence}),
        async apply({db:tx},company,op,actor,{before,after}){
          const updated=await tx.query(`UPDATE synthetic_records SET source=$1::jsonb,writes=writes+1
            WHERE company_id=$2 AND id=$3 AND source=$4::jsonb`,
            [JSON.stringify(after),company,before.id,JSON.stringify(before)]);
          assert.equal(updated.rowCount,1);
          const result=await tx.query(`INSERT INTO synthetic_receipts(company_id,operation,employee,record_id,revision)
            VALUES($1,$2,$3,$4,$5) RETURNING receipt`,[company,op.id,actor.employeeId,before.id,before.revision]);
          if(state().fail)await tx.query(`UPDATE synthetic_records SET source=jsonb_set(source,'{ledger}','"0.00"')
            WHERE company_id=$1 AND id=$2`,[company,before.id]);
          return "receipt-"+result.rows[0].receipt;
        },
        readBack:async(ctx,company,op,id)=>read(ctx.db,company,id)
      };
    },
    async inspect(){
      await tail;
      const {rows}=await db.query("SELECT company_id,source,writes FROM synthetic_records ORDER BY company_id");
      assert.deepEqual(rows[1],{company_id:8,source:{},writes:0});
      const writes=rows[0].writes;
      const receipt=await db.query("SELECT operation FROM synthetic_receipts");
      assert.equal(receipt.rows.length,writes);
      if(writes)assert.equal(receipt.rows[0].operation,p.id);
      const state=await db.query("SELECT namespace,payload FROM hmd_connector_security_records WHERE namespace IN ('approval','idempotency')");
      assert.equal(state.rows.filter(r=>r.namespace==="idempotency").length,writes);
      assert.equal(state.rows.find(r=>r.namespace==="approval").payload.status,writes?"consumed":"approved");
      return {business:{record:rows[0].source,writes}};
    }
  };
}

export async function runDatabaseCases(PGlite){
  const db=new PGlite();
  try {
    await db.exec(ddl+setup);
    assert.equal(proposals.length,26);
    for(const p of proposals){
      await exercise(p,await fixture(db,p));
      console.log("passed",p.id);
    }
  } finally {await db.close()}
}
