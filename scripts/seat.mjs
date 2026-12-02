// Da acceso en memberships como lo hace la app (sustituye a las filas antiguas de members/workspace en las pruebas).
let n=0;
export function seat(sql,email,role,client_id=null,{name='',permissions='',org='org_blau',extra=[]}={}){
 email=email.toLowerCase();const t=new Date().toISOString(),id='mem_t'+(++n);
 sql.prepare("INSERT INTO users(id,email,name,created_at) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM users WHERE email=?)").run('usr_t'+n,email,name,t,email);
 if(name)sql.prepare("UPDATE users SET name=? WHERE email=?").run(name,email);
 const uid=sql.prepare("SELECT id FROM users WHERE email=?").get(email).id,cl=role==='client';
 sql.prepare("INSERT INTO memberships(id,org_id,user_id,scope,role,client_id,permissions,created_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(org_id,user_id) DO UPDATE SET scope=excluded.scope,role=excluded.role,client_id=excluded.client_id,permissions=excluded.permissions,status='active',deleted_at=NULL")
  .run(id,org,uid,cl?'client':'agency',cl?'client_approver':role,role==='owner'||role==='team'?null:client_id,permissions,t);
 const mid=sql.prepare("SELECT id FROM memberships WHERE org_id=? AND user_id=?").get(org,uid).id;
 for(const c of extra)sql.prepare("INSERT OR IGNORE INTO membership_clients(membership_id,client_id) VALUES(?,?)").run(mid,c);
 return mid;
}
