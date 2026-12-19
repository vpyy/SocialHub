package com.socialhub.chat.document;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.CompoundIndex;
import org.springframework.data.mongodb.core.mapping.Document;
import java.time.Instant;

@Document("thread_states")
@CompoundIndex(name = "thread_inbox", def = "{userId:1,conversationId:1,following:1}")
@CompoundIndex(name = "thread_followers", def = "{rootId:1,following:1}")
public record ThreadState(@Id String id, String userId, String conversationId, String rootId,
                          Instant rootCreatedAt, Boolean following, Boolean participant, String lastReadId) {}
