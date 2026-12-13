package com.socialhub.user.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateAvatarRequest {

    @Size(max = 500, message = "URL Avatar không được vượt quá 500 ký tự")
    @Pattern(regexp = "(?i)^(?!data:).*$", message = "Không được dùng ảnh base64")
    private String avatarUrl;
}
