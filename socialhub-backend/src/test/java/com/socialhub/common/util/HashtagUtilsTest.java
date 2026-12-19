package com.socialhub.common.util;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class HashtagUtilsTest {

    @Test
    void normalizeConvertsVietnameseAndUpperCaseToUnaccentedLowercase() {
        assertThat(HashtagUtils.normalize("#Lập_Trình")).isEqualTo("lap_trinh");
        assertThat(HashtagUtils.normalize("ẨmThực")).isEqualTo("amthuc");
        assertThat(HashtagUtils.normalize("#ĐàLạt2026!")).isEqualTo("dalat2026");
        assertThat(HashtagUtils.normalize("ReactJS")).isEqualTo("reactjs");
        assertThat(HashtagUtils.normalize("   ###  ")).isEmpty();
        assertThat(HashtagUtils.normalize(null)).isEmpty();
    }
}
