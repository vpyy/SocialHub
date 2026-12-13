package com.socialhub.media;

import com.socialhub.AbstractApiTest;
import com.socialhub.media.service.FileStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartFile;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.hamcrest.Matchers.is;

class MediaUploadExceptionTest extends AbstractApiTest {

    @MockBean
    private FileStorageService fileStorageService;

    private UserTokenPair user;

    @BeforeEach
    @Override
    protected void setUpBase() {
        userRepository.deleteAll();
        user = createUserAndToken("upload_limit_user", "upload_limit@example.com");
    }

    @Test
    void uploadSizeExceededReturns413AndVietnameseMessage() throws Exception {
        doThrow(new MaxUploadSizeExceededException(10L))
                .when(fileStorageService).saveImageFile(any(MultipartFile.class));

        mockMvc.perform(multipart("/api/media/upload")
                        .file(new MockMultipartFile("file", "large.jpg", MediaType.IMAGE_JPEG_VALUE, new byte[]{1}))
                        .param("type", "image")
                        .header("Authorization", "Bearer " + user.token()))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.message", is(
                        "Tệp quá lớn. Ảnh tối đa 10 MB, video tối đa 50 MB, tài liệu tối đa 5 MB.")));
    }

    @Test
    void missingUploadedImageReturns404() throws Exception {
        mockMvc.perform(get("/uploads/images/missing-image.png"))
                .andExpect(status().isNotFound());
    }
}
