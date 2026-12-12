import { isOwner } from '../../../lib/access';
import { getReport } from '../../../lib/boards';

export async function GET(request: Request) {
  const headers={'Cache-Control':'private, no-store'};
  if(!await isOwner(request)) return Response.json({error:'Owner sign-in required.'},{status:403,headers});
  return Response.json(await getReport(),{headers});
}
