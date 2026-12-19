package com.socialhub.chat.controller;

import com.socialhub.chat.dto.ThreadSummary;
import com.socialhub.chat.service.ThreadService;
import com.socialhub.common.response.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class ThreadController {
    private final ThreadService service;

    @GetMapping("/threads")
    public ApiResponse<ThreadService.Inbox> inbox(@AuthenticationPrincipal String userId,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "false") boolean unreadOnly,
            @RequestParam(defaultValue = "false") boolean followingOnly) {
        return ApiResponse.success(service.inbox(userId, page, size, unreadOnly, followingOnly), "OK");
    }

    @GetMapping("/conversations/{id}/messages/{root}/thread")
    public ApiResponse<ThreadService.Detail> detail(@AuthenticationPrincipal String userId,
            @PathVariable String id, @PathVariable String root, @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "30") int size, @RequestParam(required = false) String before) {
        return ApiResponse.success(service.detail(id, root, userId, page, size, before), "OK");
    }

    @GetMapping("/conversations/{id}/threads")
    public ApiResponse<List<ThreadSummary>> summaries(@AuthenticationPrincipal String userId,
            @PathVariable String id, @RequestParam List<String> roots) {
        return ApiResponse.success(service.summaries(id, userId, roots), "OK");
    }

    @PutMapping("/conversations/{id}/threads/{root}/read")
    public ApiResponse<Boolean> read(@AuthenticationPrincipal String userId, @PathVariable String id,
            @PathVariable String root, @RequestParam String lastMessageId) {
        service.read(id, root, userId, lastMessageId);
        return ApiResponse.success(true, "OK");
    }

    @PutMapping("/conversations/{id}/threads/{root}/follow")
    public ApiResponse<Boolean> follow(@AuthenticationPrincipal String userId,
            @PathVariable String id, @PathVariable String root) {
        service.follow(id, root, userId, true);
        return ApiResponse.success(true, "OK");
    }

    @DeleteMapping("/conversations/{id}/threads/{root}/follow")
    public ApiResponse<Boolean> unfollow(@AuthenticationPrincipal String userId,
            @PathVariable String id, @PathVariable String root) {
        service.follow(id, root, userId, false);
        return ApiResponse.success(true, "OK");
    }
}
