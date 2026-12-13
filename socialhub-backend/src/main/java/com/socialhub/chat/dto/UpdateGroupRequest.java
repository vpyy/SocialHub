package com.socialhub.chat.dto;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateGroupRequest {
    private String groupName;
    @Size(max = 500, message = "URL ảnh không được vượt quá 500 ký tự")
    @Pattern(regexp = "(?i)^(?!data:)[\\s\\S]*$", message = "Không chấp nhận ảnh base64 nhúng")
    private String groupAvatarUrl;
    
    /** Danh sách userId cần thêm vào nhóm */
    private List<String> addMemberIds;
    
    /** Danh sách userId cần xóa khỏi nhóm */
    private List<String> removeMemberIds;
}
