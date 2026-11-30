import Api from "../api-client";

export default {
      // List own notifications (cursor-paged, optional unreadOnly)
      listNotificationsApi: (params = {}) => {
        return Api.get("/notifications", { params });
      },

      // Own unread badge count
      getUnreadNotificationCountApi: () => {
        return Api.get("/notifications/unread-count");
      },

      // Mark one notification as read
      markNotificationAsReadApi: (id) => {
        return Api.post(`/notifications/${id}/read`);
      },

      // Mark all unread notifications as read
      markAllNotificationsReadApi: () => {
        return Api.post("/notifications/read-all");
      },

      // Mint single-use 30s WebSocket ticket
      createNotificationTicketApi: (values = {}) => {
        return Api.post("/notifications/ticket", values);
      },
    };
