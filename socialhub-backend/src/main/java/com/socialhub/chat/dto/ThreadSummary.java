package com.socialhub.chat.dto;

import java.time.Instant;
import java.util.List;

public record ThreadSummary(String rootId, long replyCount, Instant lastReplyAt, String lastReplyId,
                            List<String> recentParticipantIds, long unreadCount, boolean following) {}
