package com.socialhub.user.dto;

import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateProfileDto {

    @Size(max = 500, message = "Bio không được vượt quá 500 ký tự")
    private String bio;

    @Size(max = 500, message = "URL Avatar không được vượt quá 500 ký tự")
    @Pattern(regexp = "(?i)^(?!data:).*$", message = "Không được dùng ảnh base64")
    private String avatarUrl;

    @Size(max = 500, message = "URL Avatar không được vượt quá 500 ký tự")
    @Pattern(regexp = "(?i)^(?!data:).*$", message = "Không được dùng ảnh base64")
    private String avatar;

    @Size(max = 500, message = "URL Cover không được vượt quá 500 ký tự")
    @Pattern(regexp = "(?i)^(?!data:).*$", message = "Không được dùng ảnh base64")
    private String coverUrl;

    @Size(max = 500, message = "URL Cover không được vượt quá 500 ký tự")
    @Pattern(regexp = "(?i)^(?!data:).*$", message = "Không được dùng ảnh base64")
    private String cover;

    @Size(max = 100, message = "Tên hiển thị không được vượt quá 100 ký tự")
    private String displayName;

    public String getResolvedAvatarUrl() {
        return avatarUrl != null && !avatarUrl.isBlank() ? avatarUrl : avatar;
    }

    public String getResolvedCoverUrl() {
        return coverUrl != null && !coverUrl.isBlank() ? coverUrl : cover;
    }
}
