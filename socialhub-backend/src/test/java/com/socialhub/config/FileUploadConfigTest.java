package com.socialhub.config;

import com.socialhub.AbstractApiTest;
import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class FileUploadConfigTest extends AbstractApiTest {

    @Test
    void uploadedFilesHavePublicThirtyDayCacheControl() throws Exception {
        String filename = UUID.randomUUID() + ".png";
        Path image = Paths.get("uploads", "images", filename);
        Files.createDirectories(image.getParent());

        try {
            Files.write(image, new byte[]{
                    (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A
            });

            mockMvc.perform(get("/uploads/images/" + filename))
                    .andExpect(status().isOk())
                    .andExpect(content().contentType("image/png"))
                    .andExpect(header().string("Cache-Control", containsString("max-age=2592000")))
                    .andExpect(header().string("Cache-Control", containsString("public")));
        } finally {
            Files.deleteIfExists(image);
        }
    }
}
