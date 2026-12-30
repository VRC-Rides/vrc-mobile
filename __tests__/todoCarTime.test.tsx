import { render } from "@testing-library/react-native";
import React from "react";

import { TodoList } from "@/components/TodoList";

test("a to-do deadline reads in the car's time with the zone named, not the phone's zone", () => {
  const { getByText } = render(
    <TodoList
      items={[
        {
          kind: "booking_request",
          count: 1,
          label: "1 booking request to answer: 1965 Ford Mustang",
          app_path: "/booking/15",
          due_at: "2026-12-30T17:13:00Z",
          due_text: "Dec 30, 2026, 9:13 AM, Pacific time",
        },
      ]}
    />,
  );
  expect(getByText("By Dec 30, 2026, 9:13 AM, Pacific time")).toBeTruthy();
});
