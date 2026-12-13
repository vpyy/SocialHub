package com.socialhub.config;

import com.socialhub.AbstractApiTest;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@TestPropertySource(properties = "file.upload.dir=target/test-uploads")
class FileUploadConfigTest extends AbstractApiTest {

    private final Path fixture = Paths.get("target", "test-uploads", "images", "cache-test.png");

    @BeforeEach
    void createImageFixture() throws Exception {
        Files.createDirectories(fixture.getParent());
        Files.write(fixture, new byte[]{
                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A
        });
    }

    @AfterEach
    void removeImageFixture() throws Exception {
        Files.deleteIfExists(fixture);
    }

    @Test
    void uploadedImagesHavePublicThirtyDayCacheHeader() throws Exception {
        mockMvc.perform(get("/uploads/images/cache-test.png"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "max-age=2592000, public"));
    }
}
