// Written by scripts/export-demo.ts; do not edit. A recorded demo mission (made-up data, $0), rebuilt key by key
// from the allow-list in lib/contracts/demo.ts. Typed so the type checker rejects an extra key or a wrong value.
import type { ReplayBundle } from "../contracts/replay.ts";

export const DEMO_BUNDLE: ReplayBundle = {
  "mission": {
    "id": "414393f0-1bbe-40dd-adea-a91d4a8f3775",
    "title": "Demo: spring events in Virginia",
    "status": "done",
    "isDemo": true,
    "createdAt": "2026-12-17T13:09:02.986Z",
    "startedAt": "2026-12-17T13:09:10.976Z",
    "finishedAt": "2026-12-17T16:25:36.340Z",
    "costUsd": 0
  },
  "events": [
    {
      "id": "14151",
      "agent": "manager",
      "type": "mission_started",
      "summary": "Mission received: spring events in Virginia",
      "createdAt": "2026-12-17T13:09:11.030Z",
      "taskId": "7bc41fbb-25bb-49e0-8c14-7158132cfcb7",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14152",
      "agent": "manager",
      "type": "thought",
      "summary": "Manager sends 3 scouts: Charlottesville; Richmond; DC and Northern Virginia.",
      "createdAt": "2026-12-17T13:09:11.199Z",
      "taskId": "7bc41fbb-25bb-49e0-8c14-7158132cfcb7",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14153",
      "agent": "scout",
      "type": "task_started",
      "summary": "Scout is leaving the cafe to look for: Charlottesville, spring events virginia",
      "createdAt": "2026-12-17T13:09:11.255Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14154",
      "agent": "scout",
      "type": "task_started",
      "summary": "Scout is leaving the cafe to look for: Richmond, spring events virginia",
      "createdAt": "2026-12-17T13:09:11.268Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14155",
      "agent": "scout",
      "type": "task_started",
      "summary": "Scout is leaving the cafe to look for: DC and Northern Virginia, spring events virginia",
      "createdAt": "2026-12-17T13:09:11.289Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14156",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 1).",
      "createdAt": "2026-12-17T13:09:12.780Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14157",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 1).",
      "createdAt": "2026-12-17T13:09:12.793Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14158",
      "agent": "scout",
      "type": "tool_call",
      "summary": "Scout uses web_search: demo events",
      "createdAt": "2026-12-17T13:09:12.808Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14159",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 1).",
      "createdAt": "2026-12-17T13:09:12.821Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14160",
      "agent": "scout",
      "type": "tool_call",
      "summary": "Scout uses web_search: demo events",
      "createdAt": "2026-12-17T13:09:12.833Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14161",
      "agent": "scout",
      "type": "tool_result",
      "summary": "Search returned 3 pages.",
      "createdAt": "2026-12-17T13:09:12.847Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14162",
      "agent": "scout",
      "type": "tool_call",
      "summary": "Scout uses web_search: demo events",
      "createdAt": "2026-12-17T13:09:12.859Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14163",
      "agent": "scout",
      "type": "tool_result",
      "summary": "Search returned 2 pages.",
      "createdAt": "2026-12-17T13:09:12.872Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14164",
      "agent": "scout",
      "type": "tool_call",
      "summary": "Scout calls save_lead.",
      "createdAt": "2026-12-17T13:09:12.887Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14165",
      "agent": "scout",
      "type": "tool_result",
      "summary": "Search returned 2 pages.",
      "createdAt": "2026-12-17T13:09:12.899Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14166",
      "agent": "scout",
      "type": "tool_call",
      "summary": "Scout calls save_lead.",
      "createdAt": "2026-12-17T13:09:12.913Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14167",
      "agent": "scout",
      "type": "tool_call",
      "summary": "Scout calls save_lead.",
      "createdAt": "2026-12-17T13:09:12.948Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14168",
      "agent": "scout",
      "type": "finding",
      "summary": "Found: Riverside Spring Market (Charlottesville, 2027-01-31).",
      "createdAt": "2026-12-17T13:09:12.977Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14169",
      "agent": "scout",
      "type": "finding",
      "summary": "Found: River Lights Night Market (Richmond, 2027-02-05).",
      "createdAt": "2026-12-17T13:09:13.008Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14170",
      "agent": "scout",
      "type": "tool_result",
      "summary": "Saved Riverside Spring Market.",
      "createdAt": "2026-12-17T13:09:13.022Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14171",
      "agent": "scout",
      "type": "finding",
      "summary": "Found: Potomac Food Truck Rally (Arlington, 2027-02-10).",
      "createdAt": "2026-12-17T13:09:13.035Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14172",
      "agent": "scout",
      "type": "tool_result",
      "summary": "Saved River Lights Night Market.",
      "createdAt": "2026-12-17T13:09:13.049Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14173",
      "agent": "scout",
      "type": "tool_result",
      "summary": "Saved Potomac Food Truck Rally.",
      "createdAt": "2026-12-17T13:09:13.062Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14174",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 2).",
      "createdAt": "2026-12-17T13:09:14.537Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14175",
      "agent": "scout",
      "type": "tool_call",
      "summary": "Scout calls save_lead.",
      "createdAt": "2026-12-17T13:09:14.551Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14176",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 2).",
      "createdAt": "2026-12-17T13:09:14.565Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14177",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 2).",
      "createdAt": "2026-12-17T13:09:14.593Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14178",
      "agent": "scout",
      "type": "tool_call",
      "summary": "Scout calls save_lead.",
      "createdAt": "2026-12-17T13:09:14.613Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14179",
      "agent": "scout",
      "type": "finding",
      "summary": "Found: Campus Green Food Fair (Charlottesville, 2027-02-15).",
      "createdAt": "2026-12-17T13:09:14.626Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14180",
      "agent": "scout",
      "type": "tool_call",
      "summary": "Scout calls save_lead.",
      "createdAt": "2026-12-17T13:09:14.641Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14181",
      "agent": "scout",
      "type": "tool_result",
      "summary": "Saved Campus Green Food Fair.",
      "createdAt": "2026-12-17T13:09:14.668Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14182",
      "agent": "scout",
      "type": "finding",
      "summary": "Found: Canal Walk Spring Fair (Richmond, 2027-02-23).",
      "createdAt": "2026-12-17T13:09:14.710Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14183",
      "agent": "scout",
      "type": "tool_call",
      "summary": "Scout calls save_lead.",
      "createdAt": "2026-12-17T13:09:14.725Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14184",
      "agent": "scout",
      "type": "finding",
      "summary": "Found: Campus Quad Spring Day (Arlington, 2027-03-07).",
      "createdAt": "2026-12-17T13:09:14.739Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14185",
      "agent": "scout",
      "type": "tool_result",
      "summary": "Saved Canal Walk Spring Fair.",
      "createdAt": "2026-12-17T13:09:14.752Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14186",
      "agent": "scout",
      "type": "tool_result",
      "summary": "Saved Campus Quad Spring Day.",
      "createdAt": "2026-12-17T13:09:14.778Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14187",
      "agent": "scout",
      "type": "finding",
      "summary": "Found: Old Town Music Night (Charlottesville, 2027-03-02).",
      "createdAt": "2026-12-17T13:09:14.792Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14188",
      "agent": "scout",
      "type": "tool_result",
      "summary": "Saved Old Town Music Night.",
      "createdAt": "2026-12-17T13:09:14.804Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14189",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 3).",
      "createdAt": "2026-12-17T13:09:16.285Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14190",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 3).",
      "createdAt": "2026-12-17T13:09:16.369Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14191",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 3).",
      "createdAt": "2026-12-17T13:09:16.382Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14192",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout has 2 leads; sent back to find more.",
      "createdAt": "2026-12-17T13:09:16.395Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14193",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout has 2 leads; sent back to find more.",
      "createdAt": "2026-12-17T13:09:16.408Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14194",
      "agent": "scout",
      "type": "task_finished",
      "summary": "Scout is back with 3 leads ($0.0000).",
      "createdAt": "2026-12-17T13:09:16.422Z",
      "taskId": "406ca3dc-ceaf-41f3-a124-9b91239e6815",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14195",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 4).",
      "createdAt": "2026-12-17T13:09:17.909Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14196",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout has 2 leads; sent back to find more.",
      "createdAt": "2026-12-17T13:09:17.923Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14197",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 4).",
      "createdAt": "2026-12-17T13:09:17.937Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14198",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout has 2 leads; sent back to find more.",
      "createdAt": "2026-12-17T13:09:17.949Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14199",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 5).",
      "createdAt": "2026-12-17T13:09:19.438Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14200",
      "agent": "scout",
      "type": "task_finished",
      "summary": "Scout is back with 2 leads ($0.0000).",
      "createdAt": "2026-12-17T13:09:19.451Z",
      "taskId": "fa87ad7c-cc51-4460-858a-219ca497109e",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14201",
      "agent": "scout",
      "type": "thought",
      "summary": "Scout thinks (step 5).",
      "createdAt": "2026-12-17T13:09:19.464Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14202",
      "agent": "scout",
      "type": "task_finished",
      "summary": "Scout is back with 2 leads ($0.0000).",
      "createdAt": "2026-12-17T13:09:19.478Z",
      "taskId": "c34bea70-3b8a-491c-b211-a1e563c7f318",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14203",
      "agent": "manager",
      "type": "handoff",
      "summary": "Scouts hand 7 leads to the manager: 7 events, 0 duplicates merged.",
      "createdAt": "2026-12-17T13:09:19.493Z",
      "taskId": "7bc41fbb-25bb-49e0-8c14-7158132cfcb7",
      "handoffFrom": "scout",
      "handoffTo": "manager"
    },
    {
      "id": "14204",
      "agent": "manager",
      "type": "handoff",
      "summary": "Manager hands 7 leads to the analyst.",
      "createdAt": "2026-12-17T13:09:19.508Z",
      "taskId": "7bc41fbb-25bb-49e0-8c14-7158132cfcb7",
      "handoffFrom": "manager",
      "handoffTo": "analyst"
    },
    {
      "id": "14205",
      "agent": "analyst",
      "type": "task_started",
      "summary": "Analyst is checking 7 leads against past events.",
      "createdAt": "2026-12-17T13:09:19.534Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14206",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks similar_past_events.",
      "createdAt": "2026-12-17T13:09:19.574Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14207",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "similar_past_events answered.",
      "createdAt": "2026-12-17T13:09:19.649Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14208",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks calendar.",
      "createdAt": "2026-12-17T13:09:19.662Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14209",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "calendar answered.",
      "createdAt": "2026-12-17T13:09:19.678Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14210",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks similar_past_events.",
      "createdAt": "2026-12-17T13:09:19.691Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14211",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "similar_past_events answered.",
      "createdAt": "2026-12-17T13:09:19.706Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14212",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks calendar.",
      "createdAt": "2026-12-17T13:09:19.719Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14213",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "calendar answered.",
      "createdAt": "2026-12-17T13:09:19.734Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14214",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks similar_past_events.",
      "createdAt": "2026-12-17T13:09:19.747Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14215",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "similar_past_events answered.",
      "createdAt": "2026-12-17T13:09:19.762Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14216",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks calendar.",
      "createdAt": "2026-12-17T13:09:19.774Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14217",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "calendar answered.",
      "createdAt": "2026-12-17T13:09:19.787Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14218",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks similar_past_events.",
      "createdAt": "2026-12-17T13:09:19.800Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14219",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "similar_past_events answered.",
      "createdAt": "2026-12-17T13:09:19.814Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14220",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks calendar.",
      "createdAt": "2026-12-17T13:09:19.828Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14221",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "calendar answered.",
      "createdAt": "2026-12-17T13:09:19.843Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14222",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks similar_past_events.",
      "createdAt": "2026-12-17T13:09:19.856Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14223",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "similar_past_events answered.",
      "createdAt": "2026-12-17T13:09:19.869Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14224",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks calendar.",
      "createdAt": "2026-12-17T13:09:19.882Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14225",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "calendar answered.",
      "createdAt": "2026-12-17T13:09:19.900Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14226",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks similar_past_events.",
      "createdAt": "2026-12-17T13:09:19.913Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14227",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "similar_past_events answered.",
      "createdAt": "2026-12-17T13:09:19.927Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14228",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks calendar.",
      "createdAt": "2026-12-17T13:09:19.942Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14229",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "calendar answered.",
      "createdAt": "2026-12-17T13:09:19.955Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14230",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks similar_past_events.",
      "createdAt": "2026-12-17T13:09:19.969Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14231",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "similar_past_events answered.",
      "createdAt": "2026-12-17T13:09:19.983Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14232",
      "agent": "analyst",
      "type": "tool_call",
      "summary": "Analyst asks calendar.",
      "createdAt": "2026-12-17T13:09:19.996Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14233",
      "agent": "analyst",
      "type": "tool_result",
      "summary": "calendar answered.",
      "createdAt": "2026-12-17T13:09:20.009Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14234",
      "agent": "analyst",
      "type": "thought",
      "summary": "Analyst writes up Riverside Spring Market.",
      "createdAt": "2026-12-17T13:09:21.526Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14235",
      "agent": "analyst",
      "type": "finding",
      "summary": "Scored Riverside Spring Market: 45/100.",
      "createdAt": "2026-12-17T13:09:21.559Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14236",
      "agent": "analyst",
      "type": "thought",
      "summary": "Analyst writes up Campus Green Food Fair.",
      "createdAt": "2026-12-17T13:09:23.073Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14237",
      "agent": "analyst",
      "type": "finding",
      "summary": "Scored Campus Green Food Fair: 75/100.",
      "createdAt": "2026-12-17T13:09:23.103Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14238",
      "agent": "analyst",
      "type": "thought",
      "summary": "Analyst writes up Old Town Music Night.",
      "createdAt": "2026-12-17T13:09:24.617Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14239",
      "agent": "analyst",
      "type": "finding",
      "summary": "Scored Old Town Music Night: 60/100.",
      "createdAt": "2026-12-17T13:09:24.644Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14240",
      "agent": "analyst",
      "type": "thought",
      "summary": "Analyst writes up River Lights Night Market.",
      "createdAt": "2026-12-17T13:09:26.158Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14241",
      "agent": "analyst",
      "type": "finding",
      "summary": "Scored River Lights Night Market: 60/100.",
      "createdAt": "2026-12-17T13:09:26.184Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14242",
      "agent": "analyst",
      "type": "thought",
      "summary": "Analyst writes up Canal Walk Spring Fair.",
      "createdAt": "2026-12-17T13:09:27.706Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14243",
      "agent": "analyst",
      "type": "finding",
      "summary": "Scored Canal Walk Spring Fair: 20/100.",
      "createdAt": "2026-12-17T13:09:27.736Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14244",
      "agent": "analyst",
      "type": "thought",
      "summary": "Analyst writes up Potomac Food Truck Rally.",
      "createdAt": "2026-12-17T13:09:29.250Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14245",
      "agent": "analyst",
      "type": "finding",
      "summary": "Scored Potomac Food Truck Rally: 55/100.",
      "createdAt": "2026-12-17T13:09:29.291Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14246",
      "agent": "analyst",
      "type": "thought",
      "summary": "Analyst writes up Campus Quad Spring Day.",
      "createdAt": "2026-12-17T13:09:30.804Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14247",
      "agent": "analyst",
      "type": "finding",
      "summary": "Scored Campus Quad Spring Day: 80/100.",
      "createdAt": "2026-12-17T13:09:30.832Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14248",
      "agent": "analyst",
      "type": "task_finished",
      "summary": "Analyst scored 7 leads ($0.0000).",
      "createdAt": "2026-12-17T13:09:30.850Z",
      "taskId": "1bd7432c-c522-459a-8e2d-c22f3133b282",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14249",
      "agent": "manager",
      "type": "handoff",
      "summary": "Manager sends the menu agent to Arlington for the top lead, Campus Quad Spring Day.",
      "createdAt": "2026-12-17T13:09:30.863Z",
      "taskId": "7bc41fbb-25bb-49e0-8c14-7158132cfcb7",
      "handoffFrom": "manager",
      "handoffTo": "menu"
    },
    {
      "id": "14250",
      "agent": "menu",
      "type": "task_started",
      "summary": "Menu agent is leaving the cafe to look for: ",
      "createdAt": "2026-12-17T13:09:30.930Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14251",
      "agent": "menu",
      "type": "thought",
      "summary": "Menu agent thinks (step 1).",
      "createdAt": "2026-12-17T13:09:32.444Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14252",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent uses web_fetch: https://demo-cafe-a.example.org/menu",
      "createdAt": "2026-12-17T13:09:32.465Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14253",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Read page https://demo-cafe-a.example.org/menu.",
      "createdAt": "2026-12-17T13:09:32.480Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14254",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent uses web_fetch: https://demo-cafe-b.example.org/menu",
      "createdAt": "2026-12-17T13:09:32.499Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14255",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Read page https://demo-cafe-b.example.org/menu.",
      "createdAt": "2026-12-17T13:09:32.512Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14256",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent uses web_fetch: https://demo-cafe-c.example.org/menu",
      "createdAt": "2026-12-17T13:09:32.524Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14257",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Read page https://demo-cafe-c.example.org/menu.",
      "createdAt": "2026-12-17T13:09:32.538Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14258",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent uses web_fetch: https://demo-cafe-d.example.org/menu",
      "createdAt": "2026-12-17T13:09:32.551Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14259",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Read page https://demo-cafe-d.example.org/menu.",
      "createdAt": "2026-12-17T13:09:32.564Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14260",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent calls save_menu_item.",
      "createdAt": "2026-12-17T13:09:32.577Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14261",
      "agent": "menu",
      "type": "finding",
      "summary": "Price: Demo Cafe A Latte $4.25.",
      "createdAt": "2026-12-17T13:09:32.604Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14262",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Saved Latte at Demo Cafe A.",
      "createdAt": "2026-12-17T13:09:32.617Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14263",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent calls save_menu_item.",
      "createdAt": "2026-12-17T13:09:32.630Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14264",
      "agent": "menu",
      "type": "finding",
      "summary": "Price: Demo Cafe A Cold Brew $5.25.",
      "createdAt": "2026-12-17T13:09:32.656Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14265",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Saved Cold Brew at Demo Cafe A.",
      "createdAt": "2026-12-17T13:09:32.668Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14266",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent calls save_menu_item.",
      "createdAt": "2026-12-17T13:09:32.680Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14267",
      "agent": "menu",
      "type": "finding",
      "summary": "Price: Demo Cafe B Latte $4.75.",
      "createdAt": "2026-12-17T13:09:32.706Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14268",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Saved Latte at Demo Cafe B.",
      "createdAt": "2026-12-17T13:09:32.719Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14269",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent calls save_menu_item.",
      "createdAt": "2026-12-17T13:09:32.732Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14270",
      "agent": "menu",
      "type": "finding",
      "summary": "Price: Demo Cafe B Latte (large) $5.50.",
      "createdAt": "2026-12-17T13:09:32.757Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14271",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Saved Latte (large) at Demo Cafe B.",
      "createdAt": "2026-12-17T13:09:32.770Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14272",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent calls save_menu_item.",
      "createdAt": "2026-12-17T13:09:32.783Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14273",
      "agent": "menu",
      "type": "finding",
      "summary": "Price: Demo Cafe B Cold Brew $5.50.",
      "createdAt": "2026-12-17T13:09:32.808Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14274",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Saved Cold Brew at Demo Cafe B.",
      "createdAt": "2026-12-17T13:09:32.821Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14275",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent calls save_menu_item.",
      "createdAt": "2026-12-17T13:09:32.834Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14276",
      "agent": "menu",
      "type": "finding",
      "summary": "Price: Demo Cafe B Chai Latte $5.00.",
      "createdAt": "2026-12-17T13:09:32.872Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14277",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Saved Chai Latte at Demo Cafe B. (saved as 'other': the menu's name did not match that drink)",
      "createdAt": "2026-12-17T13:09:32.891Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14278",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent calls save_menu_item.",
      "createdAt": "2026-12-17T13:09:32.906Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14279",
      "agent": "menu",
      "type": "finding",
      "summary": "Price: Demo Cafe B Matcha Latte $5.75.",
      "createdAt": "2026-12-17T13:09:32.934Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14280",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Saved Matcha Latte at Demo Cafe B.",
      "createdAt": "2026-12-17T13:09:32.950Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14281",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent calls save_menu_item.",
      "createdAt": "2026-12-17T13:09:32.964Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14282",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Rejected: the price 3.50 is not written as a price in the quote.",
      "createdAt": "2026-12-17T13:09:32.977Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14283",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent calls save_menu_item.",
      "createdAt": "2026-12-17T13:09:32.994Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14284",
      "agent": "menu",
      "type": "finding",
      "summary": "Price: Demo Cafe C Latte $5.00.",
      "createdAt": "2026-12-17T13:09:33.020Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14285",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Saved Latte at Demo Cafe C.",
      "createdAt": "2026-12-17T13:09:33.034Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14286",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent calls save_menu_item.",
      "createdAt": "2026-12-17T13:09:33.047Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14287",
      "agent": "menu",
      "type": "finding",
      "summary": "Price: Demo Cafe C Cold Brew $5.75.",
      "createdAt": "2026-12-17T13:09:33.073Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14288",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Saved Cold Brew at Demo Cafe C.",
      "createdAt": "2026-12-17T13:09:33.086Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14289",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent calls save_menu_item.",
      "createdAt": "2026-12-17T13:09:33.100Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14290",
      "agent": "menu",
      "type": "finding",
      "summary": "Price: Demo Cafe C Hot Chocolate $4.25.",
      "createdAt": "2026-12-17T13:09:33.126Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14291",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Saved Hot Chocolate at Demo Cafe C.",
      "createdAt": "2026-12-17T13:09:33.140Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14292",
      "agent": "menu",
      "type": "tool_call",
      "summary": "Menu agent calls save_menu_item.",
      "createdAt": "2026-12-17T13:09:33.153Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14293",
      "agent": "menu",
      "type": "tool_result",
      "summary": "Rejected: this site's robots.txt does not allow it, so its data is not kept.",
      "createdAt": "2026-12-17T13:09:33.166Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14294",
      "agent": "menu",
      "type": "thought",
      "summary": "Menu agent thinks (step 2).",
      "createdAt": "2026-12-17T13:09:34.680Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14295",
      "agent": "menu",
      "type": "task_finished",
      "summary": "Menu agent is back with 10 items ($0.0000).",
      "createdAt": "2026-12-17T13:09:34.693Z",
      "taskId": "f6dc22c4-e737-450e-a13e-371dfde427c4",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14296",
      "agent": "manager",
      "type": "handoff",
      "summary": "Manager hands 10 menu prices to the pricer.",
      "createdAt": "2026-12-17T13:09:34.708Z",
      "taskId": "7bc41fbb-25bb-49e0-8c14-7158132cfcb7",
      "handoffFrom": "manager",
      "handoffTo": "pricer"
    },
    {
      "id": "14297",
      "agent": "pricer",
      "type": "task_started",
      "summary": "Pricer is pricing the menu for Campus Quad Spring Day.",
      "createdAt": "2026-12-17T13:09:34.750Z",
      "taskId": "26611805-b99a-49a5-a54c-af994da01669",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14298",
      "agent": "pricer",
      "type": "finding",
      "summary": "Price plan: 6 drinks priced, 2 changed, 0 skipped.",
      "createdAt": "2026-12-17T13:09:34.789Z",
      "taskId": "26611805-b99a-49a5-a54c-af994da01669",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14299",
      "agent": "pricer",
      "type": "task_finished",
      "summary": "Pricer is done: 6 prices, each with a citation.",
      "createdAt": "2026-12-17T13:09:34.802Z",
      "taskId": "26611805-b99a-49a5-a54c-af994da01669",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14300",
      "agent": "manager",
      "type": "handoff",
      "summary": "Manager asks the forecaster how much Campus Quad Spring Day will sell.",
      "createdAt": "2026-12-17T13:09:34.817Z",
      "taskId": "7bc41fbb-25bb-49e0-8c14-7158132cfcb7",
      "handoffFrom": "manager",
      "handoffTo": "forecaster"
    },
    {
      "id": "14301",
      "agent": "forecaster",
      "type": "task_started",
      "summary": "Forecaster is looking at 3 past events.",
      "createdAt": "2026-12-17T13:09:34.858Z",
      "taskId": "df4422fb-f6ad-4606-bf90-4e7345669140",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14302",
      "agent": "forecaster",
      "type": "tool_call",
      "summary": "Forecaster asks sales_for_event.",
      "createdAt": "2026-12-17T13:09:34.884Z",
      "taskId": "df4422fb-f6ad-4606-bf90-4e7345669140",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14303",
      "agent": "forecaster",
      "type": "tool_result",
      "summary": "sales_for_event answered.",
      "createdAt": "2026-12-17T13:09:34.902Z",
      "taskId": "df4422fb-f6ad-4606-bf90-4e7345669140",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14304",
      "agent": "forecaster",
      "type": "tool_call",
      "summary": "Forecaster asks sales_for_event.",
      "createdAt": "2026-12-17T13:09:34.915Z",
      "taskId": "df4422fb-f6ad-4606-bf90-4e7345669140",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14305",
      "agent": "forecaster",
      "type": "tool_result",
      "summary": "sales_for_event answered.",
      "createdAt": "2026-12-17T13:09:34.929Z",
      "taskId": "df4422fb-f6ad-4606-bf90-4e7345669140",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14306",
      "agent": "forecaster",
      "type": "tool_call",
      "summary": "Forecaster asks sales_for_event.",
      "createdAt": "2026-12-17T13:09:34.944Z",
      "taskId": "df4422fb-f6ad-4606-bf90-4e7345669140",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14307",
      "agent": "forecaster",
      "type": "tool_result",
      "summary": "sales_for_event answered.",
      "createdAt": "2026-12-17T13:09:34.958Z",
      "taskId": "df4422fb-f6ad-4606-bf90-4e7345669140",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14308",
      "agent": "forecaster",
      "type": "tool_call",
      "summary": "Forecaster asks similar_past_events.",
      "createdAt": "2026-12-17T13:09:34.971Z",
      "taskId": "df4422fb-f6ad-4606-bf90-4e7345669140",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14309",
      "agent": "forecaster",
      "type": "tool_result",
      "summary": "similar_past_events answered.",
      "createdAt": "2026-12-17T13:09:34.988Z",
      "taskId": "df4422fb-f6ad-4606-bf90-4e7345669140",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14310",
      "agent": "forecaster",
      "type": "finding",
      "summary": "Forecast: 368 cups, peak 47 an hour, 2 staff.",
      "createdAt": "2026-12-17T13:09:35.020Z",
      "taskId": "df4422fb-f6ad-4606-bf90-4e7345669140",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14311",
      "agent": "forecaster",
      "type": "task_finished",
      "summary": "Forecaster is done.",
      "createdAt": "2026-12-17T13:09:35.034Z",
      "taskId": "df4422fb-f6ad-4606-bf90-4e7345669140",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14312",
      "agent": "manager",
      "type": "handoff",
      "summary": "Manager asks the drafter to write the application for Campus Quad Spring Day.",
      "createdAt": "2026-12-17T13:09:35.047Z",
      "taskId": "7bc41fbb-25bb-49e0-8c14-7158132cfcb7",
      "handoffFrom": "manager",
      "handoffTo": "drafter"
    },
    {
      "id": "14313",
      "agent": "drafter",
      "type": "task_started",
      "summary": "Drafter is writing the application for Campus Quad Spring Day.",
      "createdAt": "2026-12-17T13:09:35.088Z",
      "taskId": "7c516789-9dea-41fb-819f-50109e1969c2",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14314",
      "agent": "drafter",
      "type": "thought",
      "summary": "Drafter writes the paragraph.",
      "createdAt": "2026-12-17T13:09:36.604Z",
      "taskId": "7c516789-9dea-41fb-819f-50109e1969c2",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14315",
      "agent": "drafter",
      "type": "finding",
      "summary": "Draft application ready (7 numbers, each from a listed field). Nothing is sent.",
      "createdAt": "2026-12-17T13:09:36.636Z",
      "taskId": "7c516789-9dea-41fb-819f-50109e1969c2",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14316",
      "agent": "drafter",
      "type": "task_finished",
      "summary": "Drafter is done ($0.0000).",
      "createdAt": "2026-12-17T13:09:36.649Z",
      "taskId": "7c516789-9dea-41fb-819f-50109e1969c2",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14317",
      "agent": "manager",
      "type": "handoff",
      "summary": "Drafter hands draft attempt 1 to the checker.",
      "createdAt": "2026-12-17T13:09:36.662Z",
      "taskId": "7bc41fbb-25bb-49e0-8c14-7158132cfcb7",
      "handoffFrom": "drafter",
      "handoffTo": "checker"
    },
    {
      "id": "14318",
      "agent": "checker",
      "type": "task_started",
      "summary": "Checker reads draft attempt 1 from the database.",
      "createdAt": "2026-12-17T13:09:36.701Z",
      "taskId": "8b8a5ef0-8469-40ad-adf3-b1e1976f5cd6",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14319",
      "agent": "checker",
      "type": "thought",
      "summary": "Checker asks the model about claims in the paragraph.",
      "createdAt": "2026-12-17T13:09:38.287Z",
      "taskId": "8b8a5ef0-8469-40ad-adf3-b1e1976f5cd6",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14320",
      "agent": "checker",
      "type": "finding",
      "summary": "Check of attempt 1 passed: it can go to Kai for approval.",
      "createdAt": "2026-12-17T13:09:38.313Z",
      "taskId": "8b8a5ef0-8469-40ad-adf3-b1e1976f5cd6",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14321",
      "agent": "checker",
      "type": "task_finished",
      "summary": "Checker is done ($0.0000).",
      "createdAt": "2026-12-17T13:09:38.326Z",
      "taskId": "8b8a5ef0-8469-40ad-adf3-b1e1976f5cd6",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14322",
      "agent": "checker",
      "type": "approval_requested",
      "summary": "The checked application waits for Kai's approval.",
      "createdAt": "2026-12-17T13:09:38.489Z",
      "taskId": "8b8a5ef0-8469-40ad-adf3-b1e1976f5cd6",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14323",
      "agent": "manager",
      "type": "mission_finished",
      "summary": "Mission finished with 7 leads from 3 scouts, 0 duplicates merged, 7 scored, 6 drinks priced, an application drafted (not sent) and checked: it waits for approval.",
      "createdAt": "2026-12-17T13:09:38.532Z",
      "taskId": "7bc41fbb-25bb-49e0-8c14-7158132cfcb7",
      "handoffFrom": null,
      "handoffTo": null
    },
    {
      "id": "14872",
      "agent": "owner",
      "type": "approval_decided",
      "summary": "The owner approved the application. Nothing was sent; the owner pastes it into the organiser's form.",
      "createdAt": "2026-12-17T16:25:36.340Z",
      "taskId": null,
      "handoffFrom": null,
      "handoffTo": null
    }
  ],
  "pins": [
    {
      "findingId": "e3fe5e06-ea12-4a46-936d-84d8046df43b",
      "title": "Riverside Spring Market",
      "city": "Charlottesville",
      "region": "cville",
      "atEventId": "14167",
      "mergedAwayAtEventId": null
    },
    {
      "findingId": "111deb32-61f0-49fa-a488-7cf76a159421",
      "title": "River Lights Night Market",
      "city": "Richmond",
      "region": "richmond",
      "atEventId": "14168",
      "mergedAwayAtEventId": null
    },
    {
      "findingId": "bc9b92b4-f758-4a18-849f-4922c2bab0da",
      "title": "Potomac Food Truck Rally",
      "city": "Arlington",
      "region": "dc_nova",
      "atEventId": "14169",
      "mergedAwayAtEventId": null
    },
    {
      "findingId": "20c8eca6-1d6c-4ac2-b0d5-6b8f273a348b",
      "title": "Campus Green Food Fair",
      "city": "Charlottesville",
      "region": "cville",
      "atEventId": "14177",
      "mergedAwayAtEventId": null
    },
    {
      "findingId": "dcec76a2-95ef-4100-a19d-4348aea3bd00",
      "title": "Canal Walk Spring Fair",
      "city": "Richmond",
      "region": "richmond",
      "atEventId": "14181",
      "mergedAwayAtEventId": null
    },
    {
      "findingId": "f3bda491-a303-4ee9-83ca-6663f23a85db",
      "title": "Campus Quad Spring Day",
      "city": "Arlington",
      "region": "dc_nova",
      "atEventId": "14182",
      "mergedAwayAtEventId": null
    },
    {
      "findingId": "5cae678d-ad22-4f49-b9e8-09b75570b430",
      "title": "Old Town Music Night",
      "city": "Charlottesville",
      "region": "cville",
      "atEventId": "14186",
      "mergedAwayAtEventId": null
    }
  ],
  "truncated": false,
  "totalEvents": 174
};
