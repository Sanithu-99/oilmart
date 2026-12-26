// @vitest-environment node
import { beforeEach,afterEach,it,expect,vi } from "vitest";
import { Webhook } from "svix";
const state=vi.hoisted(()=>({transaction:vi.fn(),find:vi.fn(),findEvents:vi.fn(),create:vi.fn(),update:vi.fn()}));
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db/client",()=>({db:{$transaction:state.transaction}}));
import { POST } from "@/app/api/notifications/resend/route";
const secret=`whsec_${Buffer.from("qa-only-webhook-key-32-characters").toString("base64")}`;
beforeEach(()=>{vi.resetAllMocks();vi.stubEnv("RESEND_WEBHOOK_SECRET",secret);state.transaction.mockImplementation(work=>work({storeSetting:{findUnique:state.find,create:state.create},notification:{findMany:state.findEvents,update:state.update}}));state.findEvents.mockResolvedValue([{id:"n1",maxAttempts:5,payload:{providerMessageId:"email-qa"}}]);});
afterEach(()=>vi.unstubAllEnvs());
function request(type="email.delivered",tamper=false){const id="msg_qa_001",timestamp=new Date(),body=JSON.stringify({type,created_at:timestamp.toISOString(),data:{email_id:"email-qa"}}),signature=new Webhook(secret).sign(id,timestamp,body);return new Request("http://localhost/api/notifications/resend",{method:"POST",headers:{"svix-id":id,"svix-timestamp":String(Math.floor(timestamp.getTime()/1000)),"svix-signature":signature},body:tamper?body+" ":body});}
it("rejects missing or tampered signatures before touching records",async()=>{expect((await POST(request("email.delivered",true))).status).toBe(400);expect(state.transaction).not.toHaveBeenCalled();});
it("records delivery only after a signed provider event and ignores a replay",async()=>{expect((await POST(request())).status).toBe(200);expect(state.update).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({status:"SENT",payload:expect.objectContaining({providerState:"email.delivered"})})}));state.find.mockResolvedValue({id:"seen"});state.update.mockClear();expect((await POST(request())).status).toBe(200);expect(state.update).not.toHaveBeenCalled();});
it("marks bounces as failures without automatically retrying a permanently rejected recipient",async()=>{expect((await POST(request("email.bounced"))).status).toBe(200);expect(state.update).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({status:"FAILED",attempts:5})}));});
