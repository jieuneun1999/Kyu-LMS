"use client";
import { create } from "zustand";
import type { AcademicItem, PersonalProgress, ItemSource } from "@/features/academic-items/types";
import type { Course } from "@/features/courses/types";
import type { ActivityEvent } from "@/features/updates/types";
import type { TaskDraft } from "@/features/personal-tasks/contract";
import { parseSavedTask } from "@/features/personal-tasks/contract";
import { TaskApiError, taskApi, taskItem, taskSnapshot, workspaceApi } from "@/features/personal-tasks/client";
import { DEMO_ITEMS } from "@/features/academic-items/mock-data";
import { DEMO_COURSES } from "@/features/courses/mock-data";
import { DEMO_EVENTS } from "@/features/updates/mock-data";
const sampleItems=DEMO_ITEMS.filter(item=>item.source!=="personal" && item.isDemo);
const defaultFilters={source:"all",personalStatus:"all",courseId:"all"} as const;
interface AcademicFilters {source:ItemSource|"all";personalStatus:PersonalProgress|"all";courseId:string;}
interface AcademicStore {
  ownerId:string|null;
  epoch:number;
  loadToken:number;
  items:AcademicItem[];
  courses:Course[];
  events:ActivityEvent[];
  /** Course materials from simulated_lms (Google has none yet). */
  materials:AcademicItem[];
  sampleMode:boolean;
  providerReady:boolean;
  setSampleMode:(enabled:boolean)=>void;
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
  updatePersonalProgress:(itemId:string,status:PersonalProgress)=>Promise<boolean>;
  clearTaskError:()=>void;
  setFilter:<K extends keyof AcademicFilters>(key:K,value:AcademicFilters[K])=>void;
  setViewMode:(mode:"list"|"calendar")=>void;
  markEventRead:(eventId:string)=>void;
}
function broadcast() {
  try { localStorage.setItem("kyu-task-refresh",crypto.randomUUID()); } catch {}
}
export const useAcademicStore=create<AcademicStore>((set,get)=> {
  function expireSession() {
    set(state=>({ownerId:null,epoch:state.epoch+1,loadToken:state.loadToken+1,items:[],courses:[],events:[],materials:[],sampleMode:false,pendingIds:[],taskStatus:"signed-out",taskError:"Your account changed or session expired. Reopen the workspace.",taskErrorCode:"SESSION_CHANGED"}));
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
        set({taskError:error instanceof TaskApiError ? error.message : "Your change was not confirmed. Retry to check and save it safely.",taskErrorCode:error instanceof TaskApiError ? error.code : "UNAVAILABLE"});
      }
      return null;
    } finally {
      if(get().ownerId===ownerId && get().epoch===epoch) set(state=>({pendingIds:state.pendingIds.filter(id=>id!==key)}));
    }
  }
  return {
    sessionChanged:expireSession,
    ownerId:null,epoch:0,loadToken:0,items:[],courses:[],events:[],materials:[],sampleMode:false,providerReady:true,filters:defaultFilters,viewMode:"list",taskStatus:"idle",taskError:null,taskErrorCode:null,pendingIds:[],
    setSampleMode:enabled=>set(state=>({sampleMode:enabled,items:[...state.items.filter(i=>!i.isDemo),...(enabled?sampleItems:[])],courses:[...state.courses.filter(c=>!c.isDemo),...(enabled?DEMO_COURSES:[])],events:[...state.events.filter(e=>!e.isDemo),...(enabled?DEMO_EVENTS:[])],filters:defaultFilters})),
    startSession:ownerId=>set(state=>({ownerId,epoch:state.epoch+1,loadToken:state.loadToken+1,items:[],courses:[],events:[],materials:[],sampleMode:false,providerReady:true,filters:defaultFilters,taskStatus:"loading",taskError:null,taskErrorCode:null,pendingIds:[]})),
    resetSession:()=>set(state=>({ownerId:null,epoch:state.epoch+1,loadToken:state.loadToken+1,items:[],courses:[],events:[],materials:[],sampleMode:false,providerReady:true,filters:defaultFilters,taskStatus:"idle",taskError:null,taskErrorCode:null,pendingIds:[]})),
    loadTasks:async()=> {
      const {ownerId,epoch,taskStatus}=get();
      if(!ownerId) return;
      const token=get().loadToken+1;
      set({loadToken:token,taskStatus:taskStatus==="ready" || taskStatus==="refreshing" ? "refreshing" : "loading"});
      try {
        const snapshot=taskSnapshot(await workspaceApi(ownerId,"/api/academic-data"));
        if(get().ownerId!==ownerId || get().epoch!==epoch || get().loadToken!==token) return;
        const readIds=new Set(get().events.filter(e=>e.isRead).map(e=>e.id));
        const liveEvents=snapshot.events.map(e=>readIds.has(e.id)?{...e,isRead:true}:e);
        set({materials:snapshot.materials,events:[...liveEvents,...get().events.filter(e=>e.isDemo)],items:[...snapshot.tasks,...(get().sampleMode?get().items.filter(i=>i.isDemo && i.source!=="personal"):[])],courses:[...snapshot.courses,...(get().sampleMode?DEMO_COURSES:[])],providerReady:snapshot.providerReady,taskStatus:"ready",taskError:null,taskErrorCode:null});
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
        if(!item || item.isDemo || item.source!=="personal" || !item.version) return null;
        return writeTask(itemId,ownerId=>taskApi(ownerId,"/"+itemId,"PATCH",{kind:"edit",draft,expectedVersion:expectedVersion ?? item.version}));
      }
      return writeTask("new",ownerId=>taskApi(ownerId,"","POST",{requestId,draft}));
    },
    deleteTask:async itemId=> {
      const item=get().items.find(i=>i.id===itemId);
      if(!item || item.isDemo || item.source!=="personal" || !item.version || get().pendingIds.includes(itemId)) return false;
      const ownerId=get().ownerId,epoch=get().epoch;
      let confirmed=false;
      await writeTask(itemId,async ownerId=>{const result=await taskApi(ownerId,"/"+itemId,"DELETE",{expectedVersion:item.version});confirmed=true;return result;},true);
      return confirmed && get().ownerId===ownerId && get().epoch===epoch && !get().items.some(i=>i.id===itemId);
    },
    updatePersonalProgress:async(itemId,status)=> {
      const item=get().items.find(i=>i.id===itemId);
      if(!item) return false;
      if(item.isDemo){set(state=>({items:state.items.map(i=>i.id===itemId?{...i,personalProgress:status}:i)}));return true;}
      if((item.source==="google_classroom" || item.source==="simulated_lms") && item.version) {
        const {ownerId,epoch,pendingIds}=get();
        if(!ownerId || pendingIds.includes(itemId))return false;
        set({pendingIds:[...pendingIds,itemId],taskError:null,taskErrorCode:null});
        try {
          const result=await workspaceApi(ownerId,"/api/academic-items/"+itemId+"/progress","POST",{progress:status,expectedVersion:item.version});
          if(get().ownerId!==ownerId || get().epoch!==epoch)return false;
          if(!result || typeof result!=="object" || !("progress" in result) || result.progress!==status)throw new Error("Progress was not confirmed.");
          await get().loadTasks();broadcast();return true;
        } catch(error) {
          if(get().ownerId===ownerId && get().epoch===epoch) {
            if(error instanceof TaskApiError && ["UNAUTHENTICATED","SESSION_CHANGED"].includes(error.code))expireSession();
            else {if(error instanceof TaskApiError && error.code==="CONFLICT")await get().loadTasks();set({taskError:error instanceof Error?error.message:"Progress could not be saved.",taskErrorCode:error instanceof TaskApiError?error.code:"UNAVAILABLE"});}
          }
          return false;
        } finally {if(get().ownerId===ownerId && get().epoch===epoch)set(state=>({pendingIds:state.pendingIds.filter(id=>id!==itemId)}));}
      }
      if(item.source!=="personal" || !item.version) return false;
      return !!await writeTask(itemId,ownerId=>taskApi(ownerId,"/"+itemId,"PATCH",{kind:"progress",progress:status,expectedVersion:item.version}));
    },
    clearTaskError:()=>set({taskError:null,taskErrorCode:null}),
    setFilter:(key,value)=>set(state=>({filters:{...state.filters,[key]:value}})),
    setViewMode:viewMode=>set({viewMode}),
    markEventRead:eventId=>set(state=>({events:state.events.map(event=>event.id===eventId?{...event,isRead:true}:event)})),
  };
});
