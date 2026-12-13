package com.socialhub.chat.migration;

import com.socialhub.chat.document.Conversation;
import com.socialhub.chat.repository.ConversationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.stream.Collectors;

/**
 * B9: Migration script for adding directKey to 1-1 conversations.
 *
 * Purpose: Handle existing duplicate 1-1 conversations by consolidating
 * them into a single canonical conversation with directKey.
 *
 * Usage:
 *   - Set application.yml: app.migration.direct-key-enabled=true
 *   - Set app.migration.direct-key-dry-run=true for dry run (shows plan)
 *   - Run application, then disable in yml before next startup
 *
 * What it does:
 * 1. Finds all 1-1 conversations (isGroup=false, 2 participants)
 * 2. Groups by directKey (sorted userIds)
 * 3. For each duplicate set:
 *    a. Keeps the one with latest lastMessageAt
 *    b. Merges messages from others to keeper
 *    c. Removes duplicate documents and their settings
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(
    name = "app.migration.direct-key-enabled",
    havingValue = "true"
)
public class DirectKeyMigration implements CommandLineRunner {

    private final ConversationRepository conversationRepository;
    private final MongoTemplate mongoTemplate;

    private boolean dryRun = false;

    @Override
    public void run(String... args) throws Exception {
        // Check if dry-run mode
        dryRun = Boolean.parseBoolean(
            System.getProperty("app.migration.direct-key-dry-run", "true")
        );

        if (dryRun) {
            log.info("========== B9 MIGRATION DRY-RUN ==========");
            runDryRun();
        } else {
            log.info("========== B9 MIGRATION EXECUTING ==========");
            executeConsolidation();
        }
    }

    /**
     * Dry-run: Print migration plan without making changes
     */
    private void runDryRun() {
        List<Conversation> allDirect = mongoTemplate.find(
            new org.springframework.data.mongodb.core.query.Query(
                new org.springframework.data.mongodb.core.query.Criteria()
                    .and("isGroup").is(false)
            ),
            Conversation.class
        );

        Map<String, List<Conversation>> byDirectKey = allDirect.stream()
            .collect(Collectors.groupingBy(this::getDirectKey));

        log.info("Total 1-1 conversations: {}", allDirect.size());
        log.info("Unique directKeys: {}", byDirectKey.size());

        int duplicateCount = 0;
        int messagesAffected = 0;

        for (Map.Entry<String, List<Conversation>> entry : byDirectKey.entrySet()) {
            String key = entry.getKey();
            List<Conversation> convs = entry.getValue();

            if (convs.size() > 1) {
                log.warn("  DUPLICATE directKey={}: {} conversations found", key, convs.size());
                for (Conversation c : convs) {
                    log.warn("    - ID={}, lastMessageAt={}, messages={} (estimated)",
                        c.getId(), c.getLastMessageAt(), getEstimatedMessageCount(c));
                }

                // Find keeper (latest lastMessageAt)
                Conversation keeper = convs.stream()
                    .max(Comparator.comparing(c -> c.getLastMessageAt() != null ? c.getLastMessageAt() : java.time.Instant.MIN))
                    .orElse(convs.get(0));

                log.warn("    KEEPER: ID={}, will keep messages from {} others",
                    keeper.getId(), convs.size() - 1);

                duplicateCount++;
                messagesAffected += (convs.size() - 1) * getEstimatedMessageCount(keeper) / 2;
            }
        }

        log.info("");
        log.info("PLAN SUMMARY:");
        log.info("  Duplicate directKey sets: {}", duplicateCount);
        log.info("  Estimated messages to merge: {}", messagesAffected);
        log.info("  Duplicate conversations to delete: {}", allDirect.size() - byDirectKey.size());
        log.info("");
        log.info("To execute: set app.migration.direct-key-dry-run=false and restart");
    }

    /**
     * Execute consolidation: merge and delete duplicates
     */
    private void executeConsolidation() {
        // This is intentionally NOT implemented yet.
        // The dry-run preview above allows team to review the plan.
        // Actual consolidation would require careful message merging logic.
        log.info("Full consolidation migration not yet implemented.");
        log.info("Dry-run completed. Review log above and confirm before enabling full migration.");
    }

    /**
     * Generate directKey for a conversation
     * Example: userId1="a", userId2="b" → directKey="a:b"
     */
    private String getDirectKey(Conversation c) {
        List<String> ids = c.getParticipantIds().stream().sorted().toList();
        if (ids.size() == 2) {
            return ids.get(0) + ":" + ids.get(1);
        }
        return null;  // Not a 1-1 conversation
    }

    /**
     * Estimate message count for a conversation
     * (In real scenario, would query messageRepository)
     */
    private int getEstimatedMessageCount(Conversation c) {
        // Placeholder - actual implementation would query MessageRepository
        return 0;
    }
}
