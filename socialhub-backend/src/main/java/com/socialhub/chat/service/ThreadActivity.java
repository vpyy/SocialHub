package com.socialhub.chat.service;

import com.socialhub.chat.dto.ThreadSummary;
import lombok.RequiredArgsConstructor;
import org.bson.Document;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

import java.util.*;

import static com.mongodb.client.model.Aggregates.*;
import static com.mongodb.client.model.Filters.*;
import static com.mongodb.client.model.Sorts.descending;

/** Derive counts from surviving replies. No counter to race, repair or backfill. */
@Component
@RequiredArgsConstructor
class ThreadActivity {
    private final MongoTemplate mongo;

    List<ThreadSummary> summaries(Collection<String> roots, String user, boolean unreadOnly, long offset, int limit) {
        if (roots.isEmpty()) return List.of();
        // Keep at most one row per author before selecting the three most recent distinct authors.
        var pipeline = List.of(
                match(and(in("threadRootId", roots), ne("isDeletedForEveryone", true))),
                project(new Document("threadRootId", 1).append("senderId", 1).append("createdAt", 1)
                        .append("stateId", new Document("$concat", List.of(user + ":", "$threadRootId")))),
                lookup("thread_states", "stateId", "_id", "state"),
                new Document("$set", Document.parse("{state:{$first:'$state'}}")),
                sort(descending("_id")),
                new Document("$group", Document.parse("""
                    { _id:{root:'$threadRootId',sender:'$senderId'}, count:{$sum:1},
                      last:{$first:'$_id'}, time:{$first:'$createdAt'}, following:{$first:'$state.following'},
                      unread:{$sum:{$cond:[{$and:[
                        {$eq:['$state.following',true]}, {$ne:['$state.userId','$senderId']},
                        {$gt:[{$toString:'$_id'},{$ifNull:['$state.lastReadId','']}]}
                      ]},1,0]}} }
                    """)),
                sort(descending("last")),
                new Document("$group", Document.parse("""
                    {_id:'$_id.root', count:{$sum:'$count'}, unread:{$sum:'$unread'},
                     last:{$first:'$last'}, time:{$first:'$time'}, following:{$first:'$following'},
                     recent:{$firstN:{input:'$_id.sender',n:3}}}
                    """)),
                match(gte("unread", unreadOnly ? 1 : 0)),
                sort(descending("last")),
                skip(Math.toIntExact(offset)), limit(limit));
        return mongo.getCollection("messages").aggregate(pipeline).allowDiskUse(true)
                .map(d -> new ThreadSummary(d.getString("_id"), d.get("count", Number.class).longValue(),
                        d.getDate("time").toInstant(), d.getObjectId("last").toHexString(),
                        d.getList("recent", String.class), d.get("unread", Number.class).longValue(),
                        Boolean.TRUE.equals(d.getBoolean("following"))))
                .into(new ArrayList<>());
    }
}
