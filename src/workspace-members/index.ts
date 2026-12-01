import type {DemoEntry} from '../catalog-types'
import {MembersTable,InviteMembers,RoleEditor,AccessRequest,WorkspaceSwitcher,InviteAccept} from './Membership'

export {MembersTable,InviteMembers,RoleEditor,AccessRequest,WorkspaceSwitcher,InviteAccept}

export const membershipEntries:DemoEntry[]=[
  {id:'members-table',title:'Members table',description:'Search the roster, update roles and manage local invitations while retaining an active owner.',Demo:MembersTable,usage:'import { MembersTable } from "./workspace-members"\n\n<MembersTable />'},
  {id:'invite-members',title:'Invite members',description:'Validate a batch of addresses and preview the seats each local invitation reserves.',Demo:InviteMembers,usage:'import { InviteMembers } from "./workspace-members"\n\n<InviteMembers />'},
  {id:'role-editor',title:'Role editor',description:'Duplicate a built-in role, configure access and model spending, then save or discard the draft.',Demo:RoleEditor,usage:'import { RoleEditor } from "./workspace-members"\n\n<RoleEditor />'},
  {id:'access-request',title:'Access request',description:'Request publishing access, simulate an owner decision and resume the approved action.',Demo:AccessRequest,usage:'import { AccessRequest } from "./workspace-members"\n\n<AccessRequest />'},
  {id:'workspace-switcher',title:'Workspace switcher',description:'Switch workspaces, join an invitation and create a locally named workspace.',Demo:WorkspaceSwitcher,usage:'import { WorkspaceSwitcher } from "./workspace-members"\n\n<WorkspaceSwitcher />'},
  {id:'invite-accept',title:'Accept invitation',description:'Check the invited account and invitation state before accepting workspace membership locally.',Demo:InviteAccept,usage:'import { InviteAccept } from "./workspace-members"\n\n<InviteAccept />'},
]
