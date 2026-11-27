package com.motoflow.notification.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import tools.jackson.databind.json.JsonMapper;

class ProblemsTest {

    /** El frontend lee problem.code en la raíz del JSON, igual que con los servicios .NET. */
    @Test
    void security_errors_have_the_code_at_the_root() throws Exception {
        var request = new MockHttpServletRequest("GET", "/api/v1/notifications");
        var response = new MockHttpServletResponse();

        Problems.write(request, response, HttpStatus.UNAUTHORIZED, "unauthorized", "Tu sesión no es válida o ya expiró.");

        var body = JsonMapper.builder().build().readTree(response.getContentAsString());
        assertEquals(401, response.getStatus());
        assertEquals("application/problem+json", response.getContentType().split(";")[0]);
        assertEquals("unauthorized", body.get("code").asString());
        assertEquals(401, body.get("status").asInt());
        assertEquals("/api/v1/notifications", body.get("instance").asString());
        assertFalse(body.has("properties"));
    }
}
