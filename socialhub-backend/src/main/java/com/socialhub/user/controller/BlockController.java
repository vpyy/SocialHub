package com.socialhub.user.controller;

import com.socialhub.common.response.ApiResponse;
import com.socialhub.user.service.BlockService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

/**
 * User blocking endpoints
 */
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class BlockController {

    private final BlockService blockService;

    private String getCurrentUserId() {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        return (String) authentication.getPrincipal();
    }

    /**
     * Check if blocked (either direction)
     */
    @GetMapping("/{userId}/block/status")
    public ResponseEntity<?> checkBlockStatus(@PathVariable String userId) {
        String currentUserId = getCurrentUserId();
        var isBlocked = blockService.isBlocked(currentUserId, userId);
        var isBlockedBy = blockService.isBlocked(userId, currentUserId);
        return ResponseEntity.ok(ApiResponse.success(new BlockStatusResponse(isBlocked, isBlockedBy)));
    }

    /**
     * Get blocked users
     */
    @GetMapping("/blocked")
    public ResponseEntity<?> getBlockedUsers() {
        var blockedUsers = blockService.getBlockedUsers(getCurrentUserId());
        return ResponseEntity.ok(ApiResponse.success(blockedUsers));
    }

    // DTO
    @lombok.Data
    @lombok.AllArgsConstructor
    public static class BlockStatusResponse {
        private boolean isBlocked;
        private boolean isBlockedBy;

        public BlockStatusResponse(boolean isBlocked) {
            this.isBlocked = isBlocked;
            this.isBlockedBy = false;
        }
    }
}
