import { render, screen } from "@testing-library/react-native";
import { ScrollView, Text } from "react-native";

import { StepShell, StepSummary } from "@/components/StepShell";

describe("step shell", () => {
  test("the car and total scroll with the questions, so an open keyboard never squeezes the questions into a sliver", () => {
    render(
      <StepShell step={1} steps={3} summary={<StepSummary name="1977 Cadillac DeVille" dates="Jan 4 to Jan 6" total="$420" />}>
        <Text>First question</Text>
      </StepShell>,
    );
    const scroll = screen.UNSAFE_getByType(ScrollView);
    expect(scroll).toBeTruthy();
    expect(scroll.findByProps({ accessibilityLabel: "1977 Cadillac DeVille. Jan 4 to Jan 6. Total $420." })).toBeTruthy();
    // The progress line stays pinned above.
    expect(screen.getByText("Step 1 of 3")).toBeTruthy();
  });
});
