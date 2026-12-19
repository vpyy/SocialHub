package com.socialhub.chat;

import com.socialhub.auth.util.JwtTokenProvider;
import com.socialhub.chat.document.Conversation;
import com.socialhub.chat.repository.ConversationRepository;
import com.socialhub.websocket.config.WebSocketConfig.StompAuthorizationInterceptor;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WebSocketThreadTest {
    @Mock ConversationRepository conversations;
    @Mock JwtTokenProvider tokens;
    @Mock MessageChannel channel;

    private boolean allowed(String user, StompCommand cmd, String dest) {
        var headers = StompHeaderAccessor.create(cmd);
        if (user != null) headers.setUser(() -> user);
        headers.setDestination(dest);
        headers.setLeaveMutable(true);
        var frame = MessageBuilder.createMessage(new byte[0], headers.getMessageHeaders());
        return new StompAuthorizationInterceptor(tokens, conversations).preSend(frame, channel) != null;
    }

    @Test
    void personalQueuesAndNotificationsRequireTheCorrectPrincipal() {
        assertThat(allowed(null, StompCommand.SUBSCRIBE, "/user/queue/messages")).isFalse();
        assertThat(allowed("a", StompCommand.SUBSCRIBE, "/user/queue/messages")).isTrue();
        assertThat(allowed("a", StompCommand.SUBSCRIBE, "/queue/messages-userB")).isFalse();
        assertThat(allowed("a", StompCommand.SUBSCRIBE, "/topic/notifications/b")).isFalse();
        assertThat(allowed("a", StompCommand.SEND, "/topic/notifications/a")).isFalse();
        assertThat(allowed("a", StompCommand.SEND, "/app/chat/typing")).isTrue();
    }

    @Test
    void typingRequiresConversationMembership() {
        var conv = Conversation.builder().participantIds(List.of("a")).build();
        when(conversations.findById("chat")).thenReturn(Optional.of(conv));
        assertThat(allowed("a", StompCommand.SUBSCRIBE, "/topic/conversation/chat/typing")).isTrue();
        assertThat(allowed("b", StompCommand.SUBSCRIBE, "/topic/conversation/chat/typing")).isFalse();
    }
}
