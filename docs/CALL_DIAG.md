# SocialHub voice/video call diagnostic

## 0. Summary

| Q | Kết luận 1 dòng | Evidence |
|---|---|---|
| Q1 | `Messages.jsx` creates the call through `chatService`, acquires local media, and waits for `call:accepted` before its caller creates/sends an offer; the REST URL behind `chatService` is KHÔNG TÌM THẤY in the allowed files. | ĐÃ TRÍCH |
| Q2 | Accept runs local media + peer setup + REST status update; `RINGING -> CONNECTING` is valid. The callback has a silent missing-`callId` return, and each `/user/queue/call` event is dispatched to the same Messages handler twice. | ĐÃ TRÍCH |
| Q3 | Caller sends offer after `call:accepted`; recipient answers after setting remote description. `CallControls` queues ICE until remote description, then drains it. | ĐÃ TRÍCH |
| Q4 | `SignalingController` maps offer/answer/ICE; `CallSignalingService` routes them to the other user queue. `CallController` exposes only ICE-server GET; call lifecycle REST mappings are KHÔNG TÌM THẤY in the allowed call package. | ĐÃ TRÍCH |
| Q5 | Backend `/user/queue/call` matches frontend subscription; all three frontend `/app/call/{id}/{offer,answer,ice-candidate}` destinations match the configured prefix and mappings. The interceptor logs unauthorized destinations but returns the message. | ĐÃ TRÍCH |
| Q6 | Remote audio/video requires `ontrack`; remote video is rendered only for a connected video call. Messages sets React status to connected, but the caller-side state manager remains `CALLING` and its `setConnected()` error is swallowed. | ĐÃ TRÍCH |
| Q7 | Live ICE GET returned two Google STUN URLs and no TURN credentials. Production Messages uses hard-coded `CallControls` STUN and does not use this GET. | ĐÃ TRÍCH |
| Q8 | No secure-context/API-presence checks or named permission-error handling were found; accept errors are logged to console without a user-facing message. | ĐÃ TRÍCH |
| Q9 | Both accounts logged in and both STOMP clients subscribed to core destinations; no shared conversation was found, so no call, offer, or answer was created and no call frames were observed. Frontend port 5173 was unreachable. | ĐÃ TRÍCH |
| Q10 | Requested refs `before-groupchat-fix` and `before-image-fix` are absent; both requested historical diff commands failed with `fatal: bad revision`. | KHÔNG TÌM THẤY |

## 1. Q1 — Bắt đầu cuộc gọi

The voice and video buttons call the same handler with different types:

```jsx
onClick={() => handleInitiateCall("VOICE")}
onClick={() => handleInitiateCall("VIDEO")}
```

`socialhub-frontend/src/pages/Messages.jsx:3344-3355`

`handleInitiateCall` invokes `chatService.initiateCall(activeConvId, otherUser.userId, callType)` and reads `response?.data?.data`. It then requests media with `audio: true` and `video: callType === "VIDEO"`; the inner catch is empty. It transitions the manager to `CALLING` and sets React status to `"calling"`:

```jsx
const response = await chatService.initiateCall(
  activeConvId,
  otherUser.userId,
  callType,
);
const callData = response?.data?.data || {};
callControlsRef.current._callType = callType;
try {
  const stream = await callControlsRef.current?.initializeStream({
    audio: true,
    video: callType === "VIDEO",
  });
  setLocalStream(stream);
} catch {}
callManagerRef.current?.initiateCall(
  callData.id || "call_" + Date.now(),
  callType,
  currentUser.id,
  otherUser.userId,
);
```

`socialhub-frontend/src/pages/Messages.jsx:2826-2848`

Messages does **not** create an `RTCPeerConnection` or send an offer in this function. Its `call:accepted` branch later initializes the peer, creates the offer, then sends it to `/app/call/{callId}/offer` (`Messages.jsx:2047-2087`, detailed in Q3).

`callApi.js` documents the REST paths and payloads:

```js
const response = await api.post(`/conversations/${conversationId}/calls`, {
  calleeId,
  callType
})
```

`socialhub-frontend/src/services/callApi.js:26-31`

```js
const response = await api.put(`/conversations/calls/${callId}`, {
  status
})
```

`socialhub-frontend/src/services/callApi.js:44-48`

The production Messages code calls `chatService.initiateCall` and `chatService.updateCallStatus`, not these imported `callApi` functions (`Messages.jsx:2829-2833`, `2902`). The implementation of `chatService` is outside the permitted read scope; the exact REST URL used by those two Messages calls is **KHÔNG TÌM THẤY** in the inspected files. The separate `CallTest.jsx` does use `callApi.initiateCall`, then `webrtcService.getMediaStream`, then `webrtcService.startCall` (`CallTest.jsx:154-175`); that test page starts its offer without waiting for a call-accepted event.

The exact SDP send helper in `webrtcService` is:

```js
const destination = `/app/call/${this.callId}/${type}`
websocketService.sendMessage(destination, payload)
```

`socialhub-frontend/src/services/webrtcService.js:311-315`

In the production Messages path, `CallControls.createOffer()` calls `createOffer`, then `setLocalDescription`, and returns the SDP (`callControls.js:296-308`); Messages sends `{ type: offer.type, sdp: offer.sdp }` (`Messages.jsx:2083-2087`).

## 2. Q2 — Người nhận và nút Chấp nhận

The call queue subscriber dispatches call events under both `"call"` and `"notification"` (`websocketService.js:104-110`). Messages registers the same `handleCallEvent` callback under both keys:

```jsx
websocketService.addListener("call", handleCallEvent);
websocketService.addListener("notification", handleCallEvent);
```

`socialhub-frontend/src/pages/Messages.jsx:2174-2181`

Thus one frame received on `/user/queue/call` invokes `handleCallEvent` twice: `websocketService.js:105-110` dispatches both keys, and `websocketService.js:264-268` calls every listener in each key's separate list.

The incoming branch expects a `callData` object nested under the notification, copies `callData.id` into `callState.callId`, and suppresses any exception from `receiveCall`:

```jsx
if (notification.type === "call:incoming") {
  const incomingType = notification.callData?.type || "VOICE";
  setCallState({
    active: true,
    type: incomingType,
    otherUser: {
      userId: notification.callData?.initiator,
      displayName: notification.callData?.initiatorName,
      avatarUrl: notification.callData?.initiatorAvatar,
    },
    status: "incoming",
    callId: notification.callData?.id,
  });
  try {
    callManagerRef.current?.receiveCall(
      notification.callData?.id,
      incomingType,
      notification.callData?.initiator,
      notification.callData?.receiver || currentUser.id,
    );
  } catch {}
  return;
}
```

`socialhub-frontend/src/pages/Messages.jsx:2021-2045`

`AdvancedCallModal` is rendered when `callState.active` (`Messages.jsx:4019-4037`). The modal's accept button calls `onAccept` (`AdvancedCallModal.jsx:330-336`), and Messages passes `onAccept={handleAcceptCall}` (`Messages.jsx:4021-4027`).

The button handler binding is:

```jsx
<button onClick={onAccept}>
```

`socialhub-frontend/src/components/AdvancedCallModal.jsx:330-336`

Complete `handleAcceptCall` chain, including every `await`, peer listeners, REST status update, state transition, and catch:

```jsx
const handleAcceptCall = async () => {
  try {
    if (!callState.callId) return;
    const callType = callState.type || "VOICE";
    const stream = await callControlsRef.current?.initializeStream({
      audio: true,
      video: callType === "VIDEO",
    });
    setLocalStream(stream);
    await callControlsRef.current?.initializePeerConnection();
    callControlsRef.current?.on("ice:candidate", (c) =>
      websocketService.sendMessage(
        "/app/call/" + callState.callId + "/ice-candidate",
        {
          candidate: c.candidate,
          sdpMid: c.sdpMid,
          sdpMLineIndex: c.sdpMLineIndex,
        },
      ),
    );
    callControlsRef.current?.on("track:received", (e) =>
      setRemoteStream(e.streams?.[0] || new MediaStream([e.track])),
    );
    callControlsRef.current?.on("connection:state_changed", ({ state }) => {
      if (state === "connected") {
        setCallState((prev) => ({ ...prev, status: "connected" }));
        try {
          callManagerRef.current?.setConnected();
        } catch {}
      } else if (state === "failed" || state === "disconnected")
        setCallState((prev) => ({ ...prev, status: "failed" }));
    });
    callControlsRef.current._callType = callType;
    await chatService.updateCallStatus(callState.callId, "ACCEPTED");
    callManagerRef.current?.acceptCall();
    setCallState((prev) => ({ ...prev, status: "accepted" }));
  } catch (error) {
    console.error("Failed to accept call:", error);
  }
};
```

`socialhub-frontend/src/pages/Messages.jsx:2869-2908`

The first statement returns silently when `callState.callId` is false (`Messages.jsx:2871`). `receiveCall` sets the manager to `RINGING` (`callStateMachine.js:98-115`). `acceptCall()` permits both `RINGING` and `CALLING`, then sets `CONNECTING` (`callStateMachine.js:130-140`). The transition table explicitly allows `RINGING -> CONNECTING`:

```js
[CALL_STATES.RINGING]: [CALL_STATES.CONNECTING, CALL_STATES.REJECTED, CALL_STATES.MISSED, CALL_STATES.FAILED, CALL_STATES.ENDED],
[CALL_STATES.CONNECTING]: [CALL_STATES.CONNECTED, CALL_STATES.FAILED, CALL_STATES.ENDED],
```

`socialhub-frontend/src/utils/callStateMachine.js:250-255`

`CallControls.initializeStream` calls `getUserMedia` with:

```js
{
  audio: audio ? { echoCancellation: true, noiseSuppression: true } : false,
  video: video ? {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    facingMode: this.cameraSource
  } : false
}
```

`socialhub-frontend/src/utils/callControls.js:28-39`

`initializePeerConnection` uses:

```js
const rtcConfig = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ],
  ...config
}

this.peerConnection = new RTCPeerConnection(rtcConfig)
```

`socialhub-frontend/src/utils/callControls.js:56-66`

It adds each local track only if `localStream` is present:

```js
if (this.localStream) {
  this.localStream.getTracks().forEach(track => {
    this.peerConnection.addTrack(track, this.localStream)
  })
}
```

`socialhub-frontend/src/utils/callControls.js:68-73`

The outer accept catch only calls `console.error`; it shows no error message in the modal (`Messages.jsx:2905-2907`). Other silent catches in this chain are the incoming `receiveCall` catch (`Messages.jsx:2037-2044`) and the `setConnected()` catch (`Messages.jsx:2893-2899`). The caller's initial media catch is also empty (`Messages.jsx:2836-2842`).

## 3. Q3 — Trình tự tín hiệu

Production Messages sequence as present in code:

```text
Caller -> REST abstraction: chatService.initiateCall(activeConvId, calleeId, callType)
  [Messages.jsx:2829-2833; REST implementation not in allowed files]
Caller -> browser: getUserMedia(audio=true, video=callType==="VIDEO")
  [Messages.jsx:2836-2842; CallControls.js:28-50]
Server -> callee /user/queue/call: call:incoming
  [CallSignalingService.java:124-130; WebSocketConfig prefix at :61-62]
Callee -> browser: accept button -> initializeStream -> RTCPeerConnection -> addTrack
  [AdvancedCallModal.jsx:330-335; Messages.jsx:2869-2901; CallControls.js:28-73]
Callee -> REST abstraction: updateCallStatus(callId, "ACCEPTED")
  [Messages.jsx:2902]
Server -> caller /user/queue/call: call:accepted
  [Messages.jsx:2047 expects it; actual REST handler invocation not found in allowed files]
Caller -> browser: createOffer -> setLocalDescription
Caller -> /app/call/{callId}/offer: {type, sdp}
  [Messages.jsx:2083-2087; WebSocketConfig.java:58-62]
Server -> callee /user/queue/call: {type:"offer", callId, from, sdp:{type,sdp}}
  [SignalingController.java:36-50; CallSignalingService.java:95-114]
Callee -> browser: setRemoteDescription -> createAnswer -> setLocalDescription
Callee -> /app/call/{callId}/answer: {type, sdp}
  [Messages.jsx:2130-2138]
Server -> caller /user/queue/call: {type:"answer", callId, from, sdp:{type,sdp}}
  [SignalingController.java:57-71; CallSignalingService.java:95-114]
Caller -> browser: setRemoteDescription(answer)
  [Messages.jsx:2145-2152]
Both peers -> /app/call/{callId}/ice-candidate -> other peer /user/queue/call
  [Messages.jsx:2061-2069, 2104-2112, 2879-2888; CallSignalingService.java:49-50, 105-114]
```

Messages creates the caller offer only after it handles `call:accepted` (`Messages.jsx:2047-2087`). The callee handles the offer with `setRemoteDescription`, `createAnswer`, and sends the answer (`Messages.jsx:2093-2142`).

ICE arriving before `remoteDescription` is queued in the production `CallControls` path:

```js
if (!this.peerConnection || !this.peerConnection.remoteDescription) {
  this.pendingCandidates.push(candidate)
  return
}
```

`socialhub-frontend/src/utils/callControls.js:273-283`

`setRemoteDescription` drains that queue after the awaited remote-description call (`callControls.js:339-365`). The separate `webrtcService` has the same queue behavior (`webrtcService.js:259-303`).

The subscription/order evidence is: Messages attaches its callback before/while the service connects (`Messages.jsx:2174-2181`), and `websocketService` subscribes to `/user/queue/call` only in `_onConnected` (`websocketService.js:83-110`). If a call notification is sent before the recipient has connected/subscribed, no application-level replay is shown in these files. During an active call, the callee creates its peer connection before the REST accept request (`Messages.jsx:2873-2903`), and the caller waits for `call:accepted` before sending the offer (`Messages.jsx:2047-2087`).

## 4. Q4 — Backend tín hiệu, REST, Call và lỗi

The three `@MessageMapping` routes and payload classes are:

```java
@MessageMapping("/call/{callId}/offer")
public void handleOffer(
        @DestinationVariable String callId,
        @Payload SignalingMessage.SdpPayload sdp,
        SimpMessageHeaderAccessor headerAccessor)
```

`socialhub-backend/src/main/java/com/socialhub/call/controller/SignalingController.java:36-40`

```java
@MessageMapping("/call/{callId}/answer")
...
@Payload SignalingMessage.SdpPayload sdp
```

`SignalingController.java:57-61`

```java
@MessageMapping("/call/{callId}/ice-candidate")
...
@Payload SignalingMessage.IceCandidatePayload candidate
```

`SignalingController.java:78-82`

Each handler extracts the sender ID and returns after logging when it is null (`SignalingController.java:42-50, 63-71, 84-92`). `SignalingMessage.SdpPayload` has `type` and `sdp`; `IceCandidatePayload` has `candidate`, `sdpMid`, and `sdpMLineIndex` (`SignalingMessage.java:51-68`).

`CallSignalingService` checks that the call exists and that `senderId` is one of its caller/callee IDs (`CallSignalingService.java:59-77`). It ignores calls in statuses outside `RINGING`, `ACTIVE`, `CONNECTING`, `ACCEPTED`, `INITIATED` without sending an error (`:79-85`). It builds `type`, `callId`, and `from`; SDP is nested as `sdp: {type, sdp}`, and candidate fields are nested under `candidate` (`:95-110`). It routes to the other participant with:

```java
messagingTemplate.convertAndSendToUser(recipientId, "/queue/call", payload);
```

`CallSignalingService.java:113-117`

The notification method uses the supplied `type` unchanged, merges `callData` fields at the top level, and sends to the same queue:

```java
payload.put("type", type);
payload.putAll(callData);
messagingTemplate.convertAndSendToUser(recipientId, "/queue/call", payload);
```

`CallSignalingService.java:124-130`

The call document is `Call` in `com.socialhub.chat.document`; it has `id`, `conversationId`, `callerId`, `calleeId`, `status`, timestamps, duration, and `callType` (`socialhub-backend/src/main/java/com/socialhub/chat/document/Call.java:22-42`). Its status comment lists `INITIATED, RINGING, ACCEPTED, DECLINED, MISSED, ENDED` (`Call.java:12-32`). `CallSignalingService` also handles `CONNECTING`, `ACTIVE`, and `FAILED` (`CallSignalingService.java:79-92, 136-169`).

The inspected `CallController` has `@RequestMapping("/api/calls")` and one REST mapping, `@GetMapping("/ice-servers")` (`socialhub-backend/src/main/java/com/socialhub/call/controller/CallController.java:22, 49`). POST/PUT call lifecycle mappings in this `call/**` controller are **KHÔNG TÌM THẤY**. The client-side `callApi.js` documents the POST and PUT paths in Q1; the corresponding REST implementation is outside the allowed backend file scope.

HTTP security permits the WebSocket handshake and the ICE-server GET:

```java
.requestMatchers("/ws", "/ws/**").permitAll()
.requestMatchers(HttpMethod.GET, "/api/calls/ice-servers").permitAll()
```

`socialhub-backend/src/main/java/com/socialhub/config/SecurityConfig.java:54-68`

`CallController.getIceServers` adds configured STUN URLs and adds TURN only when TURN URLs and username are configured (`CallController.java:54-76`). No `@MessageExceptionHandler` was found in the allowed `call/**` and `websocket/**` trees:

```text
rg -n '@MessageExceptionHandler' socialhub-backend\src\main\java\com\socialhub\call socialhub-backend\src\main\java\com\socialhub\websocket
No matches found.
```

`SignalingController` has no error-send call after service exceptions; `CallSignalingService` throws `ValidationException` for missing/unauthorized calls (`CallSignalingService.java:60-71`).

The WebSocket JWT interceptor reads the Bearer token, calls `getUserIdFromToken`, and sets `UsernamePasswordAuthenticationToken(userId, ...)` as the Principal (`WebSocketConfig.java:123-147`). `SignalingController.extractUserId` reads that authentication principal as a `String` (`SignalingController.java:100-112`). The Principal is therefore the **user ID**, not a username. The client's STOMP `login` header is set to `this.userId`, while backend authentication is taken from `Authorization: Bearer ...` (`websocketService.js:55-68`; `WebSocketConfig.java:125-142`).

## 5. Q5 — Đối chiếu destination và ACL

### Destination backend gửi ra cho cuộc gọi

| Destination backend | Frontend subscription khớp | Evidence |
|---|---|---|
| `convertAndSendToUser(recipientId, "/queue/call", payload)` resolves under `/user` to `/user/queue/call` | Có: `client.subscribe('/user/queue/call', ...)` | `CallSignalingService.java:113-115`; `WebSocketConfig.java:61-62`; `websocketService.js:104-110` |

The call package has exactly the two send sites at `CallSignalingService.java:114` and `:129`; both use `/queue/call`.

### Mọi subscription frontend

| Frontend destination | Caller/location | Backend destination policy |
|---|---|---|
| `/user/queue/messages` | `websocketService.js:91-95` | allowed `/user/queue/**`, `WebSocketConfig.java:176-180` |
| `/user/queue/presence` | `websocketService.js:98-102` | allowed `/user/queue/**`, `WebSocketConfig.java:176-180` |
| `/user/queue/call` | `websocketService.js:104-110` | allowed `/user/queue/**`, `WebSocketConfig.java:176-180` |
| `/topic/notifications/{userId}` | `websocketService.js:113-117` | allowed only the Principal ID's topic, `WebSocketConfig.java:182-185` |
| `/topic/notifications/broadcast` | `websocketService.js:118-120` | allowed, `WebSocketConfig.java:182-185` |
| `/topic/conversation/{conversationId}/typing` | `websocketService.js:178-190`; requested by Messages at `Messages.jsx:2195-2200` | accepted by prefix; code says membership check is TODO, `WebSocketConfig.java:188-192` |

`CallTest` calls `websocketService.subscribe(handleCallMessage)` (`CallTest.jsx:47-57`); that legacy helper adds listeners to notification/call/message maps (`websocketService.js:246-255`) and does not create additional destinations.

### Mọi destination frontend SEND cho cuộc gọi

| Frontend SEND | Backend mapping after `/app` prefix | Match |
|---|---|---|
| `/app/call/{callId}/offer` | `@MessageMapping("/call/{callId}/offer")` | Có |
| `/app/call/{callId}/answer` | `@MessageMapping("/call/{callId}/answer")` | Có |
| `/app/call/{callId}/ice-candidate` | `@MessageMapping("/call/{callId}/ice-candidate")` | Có |

Frontend locations are `Messages.jsx:2084-2087, 2135-2138, 2061-2069, 2879-2888`; the mappings are `SignalingController.java:36,57,78`; the `/app` prefix is configured at `WebSocketConfig.java:58-62`. No frontend STOMP `accept` or `initiate` destination appears in these call paths: initiation and accept are REST abstractions (`Messages.jsx:2829-2833, 2902`; `callApi.js:26-30,44-48`).

The interceptor permits SEND destinations with `/app/` prefix (`WebSocketConfig.java:203-220`). For unauthorized SUBSCRIBE/SEND it logs, but `preSend` returns the original message at `:117`; the unauthorized branches do not return `null` or throw (`:195-200,223-228`). Therefore those branches are not a hard destination block in this interceptor.

## 6. Q6 — Phát hình và tiếng

Messages stores a remote stream on `track:received`:

```jsx
callControlsRef.current?.on("track:received", (e) =>
  setRemoteStream(e.streams?.[0] || new MediaStream([e.track])),
);
```

`socialhub-frontend/src/pages/Messages.jsx:2071-2073` (same pattern at `:2114-2116` and `:2889-2891`).

`CallControls` installs `peerConnection.ontrack` and emits `track:received` (`callControls.js:75-82`). `AdvancedCallModal` assigns streams with `srcObject` to local video and remote video/audio refs (`AdvancedCallModal.jsx:43-60`).

Remote video is rendered only for `callState.type === 'VIDEO' && isConnected` (`AdvancedCallModal.jsx:129-149`). Local video is rendered for a video call and has `autoPlay`, `playsInline`, and `muted` (`:151-165`). The hidden remote `<audio>` always renders with `autoPlay` and `playsInline`, without `muted` (`:363-370`).

The modal computes `isConnected` from either the manager state or `callState.status === 'connected'` (`AdvancedCallModal.jsx:38-41`). Messages sets React status to `"connected"` when the peer connection state is `"connected"` (`Messages.jsx:2074-2081, 2117-2126, 2892-2900`). For the callee, `acceptCall()` moves `RINGING -> CONNECTING`, which allows `setConnected()` (`callStateMachine.js:130-154, 253-255`). For the caller, `handleInitiateCall` sets manager state to `CALLING` (`Messages.jsx:2843-2848`); the `call:accepted` branch sets React status but does not call `callManagerRef.current.acceptCall()` (`Messages.jsx:2047-2087`). Its later `setConnected()` requires manager state `CONNECTING` and throws otherwise (`callStateMachine.js:146-149`); Messages catches that exception silently (`Messages.jsx:2077-2079`). React status can still make the modal consider the caller connected (`AdvancedCallModal.jsx:38-41`).

## 7. Q7 — ICE configuration

`webrtcService.initialize()` awaits `api.get('/calls/ice-servers')`, reads `response.data.iceServers`, and on error assigns Google STUN fallback (`webrtcService.js:30-43`). `createPeerConnection()` awaits `initialize()` only when `iceServers` is falsy, then uses `{ iceServers: this.iceServers }` in `new RTCPeerConnection(config)` (`:102-118`). `CallTest` invokes `initializeWebRTC()` on mount without awaiting it (`CallTest.jsx:40-46`); `initializeWebRTC` itself awaits `webrtcService.initialize()` (`:79-90`).

The production Messages path uses `CallControls.initializePeerConnection()` and its inline Google STUN config (`callControls.js:56-66`); its call handlers do not call `webrtcService.initialize` (`Messages.jsx:2826-2904`). Thus this GET is used by `CallTest`/`webrtcService`, not by the inspected production call path.

Live command output from `GET http://127.0.0.1:8080/api/calls/ice-servers` (TURN credential fields intentionally omitted):

```text
HTTP 200
ICE server count=1
urls=stun:stun.l.google.com:19302|stun:stun1.l.google.com:19302; username=absent; credential=absent
```

No TURN server was returned in this request.

## 8. Q8 — Secure context, APIs, và media errors

`CallControls.initializeStream` directly calls `navigator.mediaDevices.getUserMedia(...)` (`callControls.js:31-39`). `webrtcService.getMediaStream` directly calls `navigator.mediaDevices.getUserMedia(constraints)` and rethrows errors (`webrtcService.js:436-449`). The exact search was run across the eight specified call files:

```text
rg -n 'window\.isSecureContext|NotAllowedError|NotFoundError|NotReadableError' socialhub-frontend\src\services\webrtcService.js socialhub-frontend\src\utils\callStateMachine.js socialhub-frontend\src\utils\callControls.js socialhub-frontend\src\services\callApi.js socialhub-frontend\src\services\websocketService.js socialhub-frontend\src\components\AdvancedCallModal.jsx socialhub-frontend\src\pages\Messages.jsx socialhub-frontend\src\pages\CallTest.jsx
No matches found.
```

No explicit messages for those names are present in those files.

On Messages accept, the catch only logs `console.error("Failed to accept call:", error)` (`Messages.jsx:2905-2907`). CallControls logs/emits/rethrows the stream error (`callControls.js:46-50`), but no stream-error listener is registered by the inspected Messages call path (`Messages.jsx:2869-2908`). In CallTest, caught failures are added to its diagnostic log and state is set to `"FAILED"` (`CallTest.jsx:177-180, 207-210`); no per-error-name mapping appears.

## 9. Q9 — Thử nghiệm STOMP

The frontend uses `@stomp/stompjs` with `sockjs-client` and `new SockJS(WS_URL)` (`websocketService.js:1-2,4,61-68`). The diagnostic used those same installed packages and the backend SockJS endpoint `/ws` directly because the frontend port did not respond. It was run as `node temp\call-stomp-diagnostic.js` with this connection setup:

```js
webSocketFactory: () => new SockJS(`${backend}/ws`, null, { headers: { Origin: "http://localhost:5173" } }),
connectHeaders: {
  login: identity.userId,
  Authorization: `Bearer ${identity.token}`,
},
```

The temporary runner was removed after the test.

Port check output:

```text
127.0.0.1:8080 reachable=True
127.0.0.1:5173 reachable=False
```

The caller login succeeded; a generated seed user was selected from the user listing and its login succeeded. No token, password, email, or response body was printed:

```text
Caller login: HTTP 200; JWT=present; userId=present
Seed account lookup: GET /api/users?page=0&size=100 HTTP 200; matching seed users=6
Conversation lookup: GET /api/conversations?page=0&size=100 HTTP 200
Callee seed login: HTTP 200; JWT=present; userId=present
```

Both STOMP sessions connected to `http://127.0.0.1:8080/ws` using SockJS and subscribed to the five fixed frontend destinations: `/user/queue/messages`, `/user/queue/presence`, `/user/queue/call`, `/topic/notifications/{userId}`, and `/topic/notifications/broadcast`. The output below redacts the runtime user ID in the personal notification destination:

```text
Caller SUBSCRIBE /user/queue/messages
Caller SUBSCRIBE /user/queue/presence
Caller SUBSCRIBE /user/queue/call
Caller SUBSCRIBE /topic/notifications/{userId}
Caller SUBSCRIBE /topic/notifications/broadcast
Callee SUBSCRIBE /user/queue/messages
Callee SUBSCRIBE /user/queue/presence
Callee SUBSCRIBE /user/queue/call
Callee SUBSCRIBE /topic/notifications/{userId}
Callee SUBSCRIBE /topic/notifications/broadcast
STOMP RESULT: both accounts connected and subscribed to core frontend destinations
```

The test account and the six listed generated seed users had no common conversation in the returned conversation list. The frontend implements per-conversation typing subscription only when an active conversation ID exists (`Messages.jsx:2195-2200`), so no typing destination was subscribed in this run. The script therefore made no call-lifecycle REST request and sent no offer, answer, or ICE frame:

```text
Q9 NOT RUN: no common conversation; no call record, offer, or answer was created
```

No caller/callee call frame was received; no `FRAME destination=...` line was emitted. Consequently, this runtime test confirms STOMP authentication/subscription only; it does **not** confirm call-event routing or offer/answer delivery.

## 10. Q10 — Lịch sử thay đổi

The requested refs were not present in the local refs:

```text
before-groupchat-fix=NOT_FOUND
before-image-fix=NOT_FOUND
```

The requested commands returned:

```text
git diff --stat before-groupchat-fix -- socialhub-frontend\src\services\webrtcService.js socialhub-frontend\src\utils\callStateMachine.js socialhub-frontend\src\utils\callControls.js socialhub-frontend\src\services\callApi.js socialhub-frontend\src\services\websocketService.js socialhub-frontend\src\components\AdvancedCallModal.jsx socialhub-frontend\src\pages\Messages.jsx socialhub-frontend\src\pages\CallTest.jsx socialhub-frontend\.env socialhub-frontend\vite.config.js socialhub-backend\src\main\java\com\socialhub\call socialhub-backend\src\main\java\com\socialhub\websocket socialhub-backend\src\main\java\com\socialhub\config\SecurityConfig.java
fatal: bad revision 'before-groupchat-fix'

git diff --stat before-image-fix -- socialhub-frontend\src\services\webrtcService.js socialhub-frontend\src\utils\callStateMachine.js socialhub-frontend\src\utils\callControls.js socialhub-frontend\src\services\callApi.js socialhub-frontend\src\services\websocketService.js socialhub-frontend\src\components\AdvancedCallModal.jsx socialhub-frontend\src\pages\Messages.jsx socialhub-frontend\src\pages\CallTest.jsx socialhub-frontend\.env socialhub-frontend\vite.config.js socialhub-backend\src\main\java\com\socialhub\call socialhub-backend\src\main\java\com\socialhub\websocket socialhub-backend\src\main\java\com\socialhub\config\SecurityConfig.java
fatal: bad revision 'before-image-fix'
```

Therefore no before-reference comparison can be reported.

Current working-tree diff evidence (not a substitute for those missing refs):

```diff
-VITE_API_URL=http://192.168.1.2:8080
-VITE_WS_URL=http://192.168.1.2:8080/ws
```

`socialhub-frontend/.env` current diff; the current `websocketService.js` fallback is `const WS_URL = import.meta.env.VITE_WS_URL || '/ws'` (`websocketService.js:4`), and Vite proxies `/ws` to `http://localhost:8080` with `ws: true` (`vite.config.js:21-25`).

Current Messages call/signaling diff filter output:

```text
No changed call/signaling lines in current Messages diff
```

`CallTest.jsx` current diff only removes emoji from diagnostic labels (for example `-log('📞 Answering call')` / `+log('Answering call')`); it does not change call sequencing (`git diff` output for `socialhub-frontend/src/pages/CallTest.jsx`). Current Vite diff adds only the `/uploads` proxy; the `/ws` proxy lines are present but unchanged (`vite.config.js:17-25`).

The exact search for `conversation:new` in the specified frontend and backend WebSocket/call paths returned:

```text
rg -n 'conversation:new' socialhub-frontend\src\services\websocketService.js socialhub-frontend\src\pages\Messages.jsx socialhub-frontend\src\pages\CallTest.jsx socialhub-backend\src\main\java\com\socialhub\call socialhub-backend\src\main\java\com\socialhub\websocket
No matches found.
```

The current scoped stat was:

```text
socialhub-frontend/.env                   |   2 -
socialhub-frontend/src/pages/CallTest.jsx |  89 +++++++------
socialhub-frontend/src/pages/Messages.jsx | 204 +++++++++++++++++-------------
socialhub-frontend/vite.config.js         |   4 +
4 files changed, 160 insertions(+), 139 deletions(-)
```

## 11. Mâu thuẫn và điểm chưa xác nhận giữa frontend/backend

1. **Một call frame được xử lý hai lần ở Messages.** Backend routes to `/user/queue/call` (`CallSignalingService.java:114`); the service dispatches each such event as both `"call"` and `"notification"` (`websocketService.js:105-110`); Messages registers the same `handleCallEvent` under both (`Messages.jsx:2179-2180`). The `call:incoming`, `call:accepted`, `offer`, `answer`, and ICE branches therefore receive duplicate callback invocations from one call-queue frame. The incoming branch's second `receiveCall` failure is swallowed (`Messages.jsx:2037-2044`). Offer/accepted duplicate processing can enter the same asynchronous WebRTC handlers twice (`Messages.jsx:2047-2142`); the exception catch logs but does not surface a user-visible error (`:2088-2090,2140-2142`).

2. **Incoming notification payload shape is not proven end-to-end.** Messages reads `notification.callData?.id` (`Messages.jsx:2022-2035`). The allowed backend notification method writes `type` then `payload.putAll(callData)` (`CallSignalingService.java:124-129`), which places provided map fields at the top level. The method's invocation that builds `callData` is not present in the inspected `call/**` files; the live test did not create an incoming call. Whether the actual incoming frame has nested `callData` is **KHÔNG TÌM THẤY**. If `callState.callId` is absent, `handleAcceptCall` returns before showing any result (`Messages.jsx:2871`).

3. **Incoming event type names are not one defined contract.** Messages expects `"call:incoming"` (`Messages.jsx:2021`), while CallTest expects `"incoming"` (`CallTest.jsx:117`); `CallSignalingService.sendCallNotification` accepts a caller-supplied type and forwards it unchanged (`CallSignalingService.java:124-129`). The invocation's actual type argument is **KHÔNG TÌM THẤY** in allowed files.

4. **Caller state manager cannot follow its own connected transition through the inspected handler.** Messages changes caller React status on `"call:accepted"` (`Messages.jsx:2047-2049`) but does not call manager `acceptCall()` there (`:2047-2087`). The manager remains `CALLING` from initiation (`:2843-2848`); `setConnected()` requires `CONNECTING` (`callStateMachine.js:146-149`), and the resulting exception is caught silently (`Messages.jsx:2077-2079`). React status can still mark the modal connected (`AdvancedCallModal.jsx:38-41`).

5. **Call status documentation differs from signaling statuses.** The `Call` document comment lists `INITIATED, RINGING, ACCEPTED, DECLINED, MISSED, ENDED` (`Call.java:12-32`); signaling code also uses `CONNECTING`, `ACTIVE`, and `FAILED` (`CallSignalingService.java:79-92,143-168`).

6. **ICE configuration differs between call implementations.** Backend's live ICE endpoint returned two STUN URLs and no TURN (`Q7 command output`). `CallControls` uses its own two hard-coded STUN entries (`callControls.js:56-66`), while `webrtcService` fetches the endpoint (`webrtcService.js:30-43,102-118`). The production Messages call handlers use `CallControls` (`Messages.jsx:2869-2904`).

7. **No destination mismatch was found for offer/answer/ICE.** Backend uses `/app` prefix with three matching mappings (`WebSocketConfig.java:58-62`; `SignalingController.java:36,57,78`), and frontend sends those exact paths (`Messages.jsx:2061-2069,2084-2087,2135-2138`). Backend's effective user queue destination also matches the frontend call subscription (`CallSignalingService.java:114`; `websocketService.js:105-110`).

8. **Live signaling route result is unverified.** Both STOMP sessions connected, but no shared conversation existed and no call ID was created; the Q9 output states `Q9 NOT RUN: no common conversation; no call record, offer, or answer was created`.
