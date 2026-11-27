package com.motoflow.notification.infrastructure.persistence;

import com.motoflow.notification.application.Paging.PageRequest;
import com.motoflow.notification.application.Paging.PagedList;
import com.motoflow.notification.application.Ports.NotificationDto;
import com.motoflow.notification.application.Ports.NotificationQueries;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

/** Lecturas con SQL directo (el equivalente a Dapper): devuelven DTOs, no agregados. */
@Component
public class JdbcNotificationQueries implements NotificationQueries {
    private static final String COLUMNS = """
            n.id, n.channel, n.recipient_name, n.recipient_email, n.target_user_id, n.target_role, n.subject, n.body,
            n.event_type, n.status, n.attempts, n.last_error, n.created_at, n.sent_at""";

    private static final RowMapper<NotificationDto> ROW = JdbcNotificationQueries::map;

    private final NamedParameterJdbcTemplate jdbc;

    public JdbcNotificationQueries(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public PagedList<NotificationDto> listMine(PageRequest page, UUID userId, List<String> roles, boolean unreadOnly) {
        String from = """
                FROM notifications n
                LEFT JOIN notification_reads nr ON nr.notification_id = n.id AND nr.user_id = :userId
                WHERE n.channel = 'in_app'
                  AND (n.target_user_id = :userId OR (n.target_user_id IS NULL AND n.target_role = ANY(string_to_array(:roles, ','))))
                  AND (:unreadOnly = false OR coalesce(n.read_at, nr.read_at) IS NULL)
                """;
        var parameters = new MapSqlParameterSource()
                .addValue("userId", userId)
                .addValue("roles", String.join(",", roles))
                .addValue("unreadOnly", unreadOnly)
                .addValue("limit", page.size())
                .addValue("offset", page.offset());

        Integer total = jdbc.queryForObject("SELECT count(*) " + from, parameters, Integer.class);
        var items = jdbc.query(
                "SELECT " + COLUMNS + ", coalesce(n.read_at, nr.read_at) AS read_at " + from
                        + " ORDER BY n.created_at DESC LIMIT :limit OFFSET :offset",
                parameters, ROW);
        return PagedList.create(items, page, total == null ? 0 : total);
    }

    @Override
    public PagedList<NotificationDto> listSent(PageRequest page, String channel, String status, UUID customerId) {
        String from = """
                FROM notifications n
                WHERE (CAST(:channel AS text) IS NULL OR n.channel = :channel)
                  AND (CAST(:status AS text) IS NULL OR n.status = :status)
                  AND (CAST(:customerId AS uuid) IS NULL OR n.recipient_customer_id = :customerId)
                """;
        var parameters = new MapSqlParameterSource()
                .addValue("channel", blankToNull(channel), java.sql.Types.VARCHAR)
                .addValue("status", blankToNull(status), java.sql.Types.VARCHAR)
                .addValue("customerId", customerId, java.sql.Types.OTHER)
                .addValue("limit", page.size())
                .addValue("offset", page.offset());

        Integer total = jdbc.queryForObject("SELECT count(*) " + from, parameters, Integer.class);
        var items = jdbc.query(
                "SELECT " + COLUMNS + ", n.read_at " + from + " ORDER BY n.created_at DESC LIMIT :limit OFFSET :offset",
                parameters, ROW);
        return PagedList.create(items, page, total == null ? 0 : total);
    }

    private static NotificationDto map(ResultSet rs, int rowNumber) throws SQLException {
        return new NotificationDto(
                rs.getObject("id", UUID.class),
                rs.getString("channel"),
                rs.getString("recipient_name"),
                rs.getString("recipient_email"),
                rs.getObject("target_user_id", UUID.class),
                rs.getString("target_role"),
                rs.getString("subject"),
                rs.getString("body"),
                rs.getString("event_type"),
                rs.getString("status"),
                rs.getInt("attempts"),
                rs.getString("last_error"),
                instant(rs.getTimestamp("created_at")),
                instant(rs.getTimestamp("sent_at")),
                instant(rs.getTimestamp("read_at")));
    }

    private static Instant instant(Timestamp timestamp) {
        return timestamp == null ? null : timestamp.toInstant();
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
