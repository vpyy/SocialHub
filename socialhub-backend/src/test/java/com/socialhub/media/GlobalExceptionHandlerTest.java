package com.socialhub.media;

import com.socialhub.AbstractApiTest;
import com.socialhub.media.service.FileStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class GlobalExceptionHandlerTest extends AbstractApiTest {

    @MockBean
    private FileStorageService fileStorageService;

    private UserTokenPair user;

    @BeforeEach
    @Override
    protected void setUpBase() {
        super.setUpBase();
        user = createUserAndToken("large_upload_user", "large_upload@example.com");
    }

    @Test
    void uploadExceedingMultipartLimit_returns413() throws Exception {
        when(fileStorageService.saveImageFile(any()))
                .thenThrow(new MaxUploadSizeExceededException(10L));

        MockMultipartFile file = new MockMultipartFile(
                "file", "large.jpg", "image/jpeg", new byte[]{1, 2, 3});

        mockMvc.perform(multipart("/api/media/upload")
                        .file(file)
                        .param("type", "image")
                        .header("Authorization", "Bearer " + user.token()))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        "Tệp quá lớn. Ảnh tối đa 10 MB, video tối đa 50 MB, tài liệu tối đa 5 MB."));
    }
}
