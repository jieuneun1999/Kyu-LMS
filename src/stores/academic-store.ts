"use client";
import { create } from "zustand";
import type { AcademicItem, PersonalProgress, ItemSource } from "@/features/academic-items/types";
import { isPersonalTask } from "@/features/academic-items/work-status";
import type { AccountFreshness, Course, CourseTopic } from "@/features/courses/types";
import type { ActivityEvent } from "@/features/updates/types";
import { loadReadIds, saveReadIds } from "@/features/updates/announcements";
import type { TaskDraft } from "@/features/personal-tasks/contract";
import { parseSavedTask } from "@/features/personal-tasks/contract";
import {
  TaskApiError,
  deleteTaskAttachment as deleteTaskAttachmentApi,
  taskApi,
  taskItem,
  taskSnapshot,
  uploadTaskAttachment as uploadTaskAttachmentApi,
  workspaceApi,
} from "@/features/personal-tasks/client";
const defaultFilters={source:"all",personalStatus:"all",courseId:"all"} as const;
interface AcademicFilters {source:ItemSource|"all";personalStatus:PersonalProgress|"all";courseId:string;}
interface AcademicStore {
  ownerId:string|null;
  epoch:number;
  loadToken:number;
  items:AcademicItem[];
  courses:Course[];
  events:ActivityEvent[];
  /** Announcements this student has read, kept in this browser. */
  readEventIds:string[];
  /** Simulated Microsoft Teams materials with Kyu download routes. */
  materials:AcademicItem[];
  classroomMaterials:AcademicItem[];
  topics:CourseTopic[];
  freshness:AccountFreshness[];
  providerReady:boolean;
  filters:AcademicFilters;
  viewMode:"list"|"calendar";
  taskStatus:"idle"|"loading"|"ready"|"refreshing"|"error"|"signed-out";
  taskError:string|null;
  taskErrorCode:string|null;
  sessionChanged:()=>void;
  pendingIds:string[];
  startSession:(ownerId:string)=>void;
  resetSession:()=>void;
  loadTasks:()=>Promise<void>;
  saveTask:(draft:TaskDraft,requestId:string,itemId?:string,expectedVersion?:number)=>Promise<AcademicItem|null>;
  deleteTask:(itemId:string)=>Promise<boolean>;
  uploadTaskAttachment:(itemId:string,file:File,requestId:string)=>Promise<AcademicItem|null>;
  deleteTaskAttachment:(itemId:string,attachmentId:string)=>Promise<AcademicItem|null>;
  updatePersonalProgress:(itemId:string,status:PersonalProgress)=>Promise<boolean>;
  clearTaskError:()=>void;
  setFilter:<K extends keyof AcademicFilters>(key:K,value:AcademicFilters[K])=>void;
  setViewMode:(mode:"list"|"calendar")=>void;
  setEventsRead:(eventIds:readonly string[],isRead:boolean)=>void;
}
function broadcast() {
  try { localStorage.setItem("kyu-task-refresh",crypto.randomUUID()); } catch {}
}
export const useAcademicStore=create<AcademicStore>((set,get)=> {
  function expireSession() {
    set(state=>({ownerId:null,epoch:state.epoch+1,loadToken:state.loadToken+1,items:[],courses:[],events:[],readEventIds:[],materials:[],classroomMaterials:[],topics:[],freshness:[],pendingIds:[],providerReady:true,filters:defaultFilters,taskStatus:"signed-out",taskError:"Your account changed or session expired. Reopen the workspace.",taskErrorCode:"SESSION_CHANGED"}));
  }
  async function writeTask(key:string,action:(ownerId:string)=>Promise<unknown>,remove=false):Promise<AcademicItem|null> {
    const {ownerId,epoch,pendingIds}=get();
    if (!ownerId || pendingIds.includes(key)) return null;
    set({pendingIds:[...pendingIds,key],taskError:null,taskErrorCode:null});
    try {
      const data=await action(ownerId);
      if (get().ownerId!==ownerId || get().epoch!==epoch) return null;
      const item=remove ? null : taskItem(parseSavedTask(data));
      set(state=>({items:remove ? state.items.filter(i=>i.id!==key) : item ? [item,...state.items.filter(i=>i.id!==item.id)] : state.items,loadToken:state.loadToken+1,taskStatus:"ready"}));
      broadcast();
      return item;
    } catch(error) {
      if (get().ownerId===ownerId && get().epoch===epoch) {
        if(error instanceof TaskApiError && ["UNAUTHENTICATED","SESSION_CHANGED"].includes(error.code)) {expireSession();return null;}
        if (error instanceof TaskApiError && error.code==="CONFLICT") await get().loadTasks();
        if (get().ownerId!==ownerId || get().epoch!==epoch) return null;
        set({taskError:error instanceof TaskApiError ? error.message : "Your change was not confirmed. Retry to check and save it safely.",taskErrorCode:error instanceof TaskApiError ? error.code : "UNAVAILABLE"});
      }
      return null;
    } finally {
      if(get().ownerId===ownerId && get().epoch===epoch) set(state=>({pendingIds:state.pendingIds.filter(id=>id!==key)}));
    }
  }
  return {
    sessionChanged:expireSession,
    ownerId:null,epoch:0,loadToken:0,items:[],courses:[],events:[],readEventIds:[],materials:[],classroomMaterials:[],topics:[],freshness:[],providerReady:true,filters:defaultFilters,viewMode:"list",taskStatus:"idle",taskError:null,taskErrorCode:null,pendingIds:[],
    startSession:ownerId=>set(state=>({ownerId,epoch:state.epoch+1,loadToken:state.loadToken+1,items:[],courses:[],events:[],readEventIds:loadReadIds(ownerId),materials:[],classroomMaterials:[],topics:[],freshness:[],providerReady:true,filters:defaultFilters,taskStatus:"loading",taskError:null,taskErrorCode:null,pendingIds:[]})),
    resetSession:()=>set(state=>({ownerId:null,epoch:state.epoch+1,loadToken:state.loadToken+1,items:[],courses:[],events:[],readEventIds:[],materials:[],classroomMaterials:[],topics:[],freshness:[],providerReady:true,filters:defaultFilters,taskStatus:"idle",taskError:null,taskErrorCode:null,pendingIds:[]})),
    loadTasks:async()=> {
      const {ownerId,epoch,taskStatus}=get();
      if(!ownerId) return;
      const token=get().loadToken+1;
      // "loading" replaces the whole app, so only the first load uses it. A retry after an error must not.
      set({loadToken:token,taskStatus:taskStatus==="idle" || taskStatus==="loading" ? "loading" : "refreshing"});
      try {
        const snapshot=taskSnapshot(await workspaceApi(ownerId,"/api/academic-data"));
        if(get().ownerId!==ownerId || get().epoch!==epoch || get().loadToken!==token) return;
        const readIds=new Set(get().readEventIds);
        const liveEvents=snapshot.events.map(e=>readIds.has(e.id)?{...e,isRead:true}:e);
        set({materials:snapshot.materials,classroomMaterials:snapshot.classroomMaterials,topics:snapshot.topics,freshness:snapshot.freshness,events:liveEvents,items:snapshot.tasks,courses:snapshot.courses,providerReady:snapshot.providerReady,taskStatus:"ready",taskError:null,taskErrorCode:null});
      }catch(error){
        if(get().ownerId===ownerId && get().epoch===epoch && get().loadToken===token) {
          if(error instanceof TaskApiError && ["UNAUTHENTICATED","SESSION_CHANGED"].includes(error.code)) expireSession();
          else set({taskStatus:"error",taskError:error instanceof TaskApiError ? error.message : "Your tasks could not be loaded. Try again.",taskErrorCode:error instanceof TaskApiError ? error.code : "UNAVAILABLE"});
        }
      }
    },
    saveTask:async(draft,requestId,itemId,expectedVersion)=> {
      if(itemId){
        const item=get().items.find(i=>i.id===itemId);
        if(!item || item.isDemo || !isPersonalTask(item) || !item.version) return null;
        return writeTask(itemId,ownerId=>taskApi(ownerId,"/"+itemId,"PATCH",{kind:"edit",draft,expectedVersion:expectedVersion ?? item.version}));
      }
      return writeTask("new",ownerId=>taskApi(ownerId,"","POST",{requestId,draft}));
    },
    deleteTask:async itemId=> {
      const item=get().items.find(i=>i.id===itemId);
      if(!item || item.isDemo || !isPersonalTask(item) || !item.version || get().pendingIds.includes(itemId)) return false;
      const ownerId=get().ownerId,epoch=get().epoch;
      let confirmed=false;
      await writeTask(itemId,async ownerId=>{const result=await taskApi(ownerId,"/"+itemId,"DELETE",{expectedVersion:item.version});confirmed=true;return result;},true);
      return confirmed && get().ownerId===ownerId && get().epoch===epoch && !get().items.some(i=>i.id===itemId);
    },
    uploadTaskAttachment:async(itemId,file,requestId)=> {
      const item=get().items.find(i=>i.id===itemId);
      if(!item || item.isDemo || !isPersonalTask(item)) return null;
      return writeTask(itemId,ownerId=>uploadTaskAttachmentApi(ownerId,itemId,file,requestId));
    },
    deleteTaskAttachment:async(itemId,attachmentId)=> {
      const item=get().items.find(i=>i.id===itemId);
      if(!item || item.isDemo || !isPersonalTask(item)) return null;
      return writeTask(itemId,ownerId=>deleteTaskAttachmentApi(ownerId,itemId,attachmentId));
    },
    updatePersonalProgress:async(itemId,status)=> {
      const item=get().items.find(i=>i.id===itemId);
      if(!item || item.isDemo || !isPersonalTask(item) || !item.version) return false;
      return !!await writeTask(itemId,ownerId=>taskApi(ownerId,"/"+itemId,"PATCH",{kind:"progress",progress:status,expectedVersion:item.version}));
    },
    clearTaskError:()=>set({taskError:null,taskErrorCode:null}),
    setFilter:(key,value)=>set(state=>({filters:{...state.filters,[key]:value}})),
    setViewMode:viewMode=>set({viewMode}),
    setEventsRead:(eventIds,isRead)=> {
      const {ownerId,readEventIds}=get();
      if(!ownerId) return;
      const changed=new Set(eventIds);
      const kept=readEventIds.filter(id=>!changed.has(id));
      const next=isRead ? [...kept,...changed] : kept;
      saveReadIds(ownerId,next);
      set(state=>({readEventIds:next,events:state.events.map(event=>changed.has(event.id)?{...event,isRead}:event)}));
    },
  };
});
