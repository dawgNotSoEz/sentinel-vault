import type { AxiosAdapter } from "axios";

// Isolated sample workspace. No HTTP, persistent storage, or real authentication.
const user = { id: "demo-user", full_name: "Alex Morgan", email: "alex@example.org", is_active: true, role_name: "admin" };
const date = (days = 0) => new Date(Date.now() - days * 86400000).toISOString();
const categories = ["Infrastructure", "Integrations", "Development"].map((name,i) => ({ id: String(i+1), name }));
const records = ["Payments webhook", "Staging database", "Build pipeline", "Mail delivery", "Analytics API", "Local test suite"].map((name,i) => ({
  id: String(i+1), name, category_id: ["2","1","3"][i%3], description: name, created_at: date(3+i*4),
  value: "sample-only-" + (i+1), current_version: i%3+1
}));
const events = ["secret.update","secret.read_value","secret.create","auth.login"].map((action,i) => ({
  id: String(i), action, outcome: i===1 ? "denied":"success", created_at: date(i), user_id: user.id,
  resource_type: action.split(".")[0], resource_id: String(i+1), ip_address: "192.0.2.1"
}));
let serial = 100;

function respond(path: string, method: string, params: Record<string,string>, body: Record<string,string>) {
  if (path === "/auth/me") return user;
  if (path === "/roles/me") return { role:"admin", permissions:["keys:read","users:read","secrets:read","secrets:create","secrets:update","secrets:delete"] };
  if (path === "/roles/users/all") return [user, {...user,id:"demo-2",full_name:"Sam Lee",email:"sam@example.org",role_name:"developer"}];
  if (path === "/keys/kek/active") return {version: 2, status:"active",provider:"Sample vault",created_at:date(14)};
  if (path === "/keys/dek") return {total:records.length,items:records.map(r=>({id:r.id,kek_version:2,created_at:r.created_at}))};
  if (path === "/audit") {
    const rows = events.filter(e=>!params.outcome || e.outcome===params.outcome);
    const page=Number(params.page || 1);
    return {items:rows.slice((page-1)*25,page*25),total:rows.length,page,page_size:25};
  }
  if (path === "/secrets/categories") {
    if (method === "get") return [...categories];
    const category={id:String(++serial),name:body.name};
    categories.push(category);
    return category;
  }
  const [, , id, kind] = path.split("/");
  const row = records.find(r=>r.id===id);
  function log(action: string, resource_id: string) {
    events.unshift({...events[0],id:String(++serial),action,resource_id,created_at:date(),outcome:"success"});
  }
  if (path === "/secrets" && method === "get") {
    const rows=records.filter(r=>(!params.category_id || params.category_id===r.category_id) &&
      (r.name+" "+r.description).toLowerCase().includes((params.search || "").toLowerCase()));
    const page=Number(params.page || 1);
    return {items:rows.slice((page-1)*20,page*20).map(r=>({...r,value:undefined})),total:rows.length,page,page_size:20};
  }
  if (path === "/secrets" && method === "post") {
    const key=String(++serial);
    records.unshift({id:key,name:body.name,description:body.description || "",category_id:body.category_id,created_at:date(),value:body.value,current_version:1});
    log("secret.create",key);
    return {id:key};
  }
  if (!path.startsWith("/secrets/") || !row) throw Error("Sample unavailable");
  if (kind === "versions") return Array.from({length:row.current_version},(_,i)=>({
    id:id+"-"+i,version:row.current_version-i,created_at:date(i),tags:["demo"]
  }));
  if (kind === "value") { log("secret.read_value",id); return {value:row.value}; }
  if (method === "put") { row.value=body.value; row.current_version++; log("secret.update",id); }
  if (method === "delete") { records.splice(records.indexOf(row),1); log("secret.delete",id); }
  if (method === "put" || method === "delete") return {};
  throw Error("Unsupported sample operation");
}

export const demoAdapter: AxiosAdapter = async config => ({
  config,status:200,statusText:"OK",headers:{},
  data:respond(config.url || "",config.method || "get",config.params || {},JSON.parse(config.data || "{}"))
});
