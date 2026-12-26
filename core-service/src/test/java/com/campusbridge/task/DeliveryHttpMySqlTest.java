package com.campusbridge.task;

import com.campusbridge.account.enums.UserRole;
import com.campusbridge.account.security.JwtTokenIssuer;
import com.campusbridge.common.enums.Campus;
import com.campusbridge.task.dto.request.CreateTaskRequest;
import com.campusbridge.task.dto.request.DeliveryPositionRequest;
import com.campusbridge.task.enums.MatchingMode;
import com.campusbridge.task.enums.RewardType;
import com.campusbridge.task.enums.TaskCategory;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDateTime;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.http.HttpHeaders.AUTHORIZATION;
import static org.springframework.http.HttpHeaders.CACHE_CONTROL;
import static org.springframework.http.MediaType.APPLICATION_JSON;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@AutoConfigureMockMvc
class DeliveryHttpMySqlTest extends TaskMySqlSupport {
    @Autowired MockMvc mvc;
    @Autowired JwtTokenIssuer tokens;
    @Autowired ObjectMapper json;

    private String bearer(long user) {
        return "Bearer " + tokens.issueAccessToken(user, UserRole.USER, true, SESSION);
    }

    @Test
    void publicFeedCarriesOnlyPublicPinsAndDeliveryReadsArePrivateAndNotCached() throws Exception {
        var now = LocalDateTime.now();
        var body = new CreateTaskRequest(TaskCategory.ERRAND, MatchingMode.DIRECT_ACCEPT, "取书", "帮忙送书",
                Campus.主校区, "图书馆", "三社区", now.plusDays(1), now.plusDays(2), RewardType.ONLINE,
                null, "交给本人", false, "仅接单人可见", 12, "library", "dorm3-b");
        var id = tasks.createTask(asVerified(owner), body).id();
        String url = "/tasks/" + id;
        String delivery = url + "/delivery";
        clearCaller();
        String taskItem = "$.data.items[?(@.sourceId == " + id + ")]";
        mvc.perform(get("/content").param("itemTypes", "TASK").param("sortBy", "DEADLINE")
                        .param("keyword", "取书").param("size", "100"))
                .andExpect(status().isOk())
                .andExpect(jsonPath(taskItem + ".locationPin").value(hasItem("library")))
                .andExpect(jsonPath(taskItem + ".deliveryPin").value(hasItem("dorm3-b")))
                .andExpect(jsonPath(taskItem + ".routeHint").doesNotExist());
        matching.acceptDirect(asVerified(provider), id, 1);
        clearCaller();
        mvc.perform(get(delivery)).andExpect(status().isUnauthorized());
        mvc.perform(get(delivery).header(AUTHORIZATION, bearer(verifiedUser()))).andExpect(status().isForbidden());
        mvc.perform(post(delivery + "/sharing").header(AUTHORIZATION, bearer(owner))
                        .contentType(APPLICATION_JSON).content("{\"termsVersion\":1}"))
                .andExpect(status().isForbidden());
        var providerAuth = bearer(provider);
        mvc.perform(put(delivery + "/stage").header(AUTHORIZATION, providerAuth)
                        .contentType(APPLICATION_JSON).content("{\"termsVersion\":1,\"stage\":\"TO_PICKUP\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.stage").value("TO_PICKUP"));
        var response = mvc.perform(post(delivery + "/sharing").header(AUTHORIZATION, providerAuth)
                        .contentType(APPLICATION_JSON).content("{\"termsVersion\":1}"))
                .andExpect(status().isOk()).andExpect(header().string(CACHE_CONTROL, "no-store"))
                .andReturn().getResponse().getContentAsByteArray();
        var lease = UUID.fromString(json.readTree(response).path("data").path("leaseId").asText());
        var position = new DeliveryPositionRequest(lease, 1, 300, -250, 25);
        mvc.perform(put(delivery + "/position").header(AUTHORIZATION, providerAuth)
                        .contentType(APPLICATION_JSON).content(json.writeValueAsBytes(position)))
                .andExpect(status().isOk());
        mvc.perform(get(delivery).header(AUTHORIZATION, bearer(owner)))
                .andExpect(status().isOk()).andExpect(header().string(CACHE_CONTROL, "no-store"))
                .andExpect(jsonPath("$.data.position.x").value(300))
                .andExpect(jsonPath("$.data.position.z").value(-250))
                .andExpect(jsonPath("$.data.position.expiresAt").isString())
                .andExpect(jsonPath("$.data.serverTime").isString())
                .andExpect(jsonPath("$.data.position.leaseId").doesNotExist());
        mvc.perform(get(url)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.position").doesNotExist())
                .andExpect(jsonPath("$.data.deliveryStage").doesNotExist())
                .andExpect(jsonPath("$.data.routeHint").doesNotExist());
        mvc.perform(post(delivery + "/sharing/stop").header(AUTHORIZATION, providerAuth)
                        .contentType(APPLICATION_JSON).content("{\"leaseId\":\"" + lease + "\"}"))
                .andExpect(status().isOk());
        mvc.perform(get(delivery).header(AUTHORIZATION, bearer(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.position").doesNotExist());
    }
}
