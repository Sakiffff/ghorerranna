// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { DishImage } from "../dish-image";

afterEach(() => cleanup());

describe("DishImage", () => {
  it("shows the professional placeholder when no photo_url is provided", () => {
    render(<DishImage src={null} alt="Egg pudding" width={640} height={512} />);
    expect(screen.getByTestId("dish-image-placeholder")).toBeTruthy();
    expect(screen.getByText(/image coming soon/i)).toBeTruthy();
    expect(screen.queryByRole("img", { name: /^Egg pudding$/ })).toBeNull();
  });

  it("shows the placeholder when src is an empty string", () => {
    render(<DishImage src="" alt="Jhura mangsho" width={640} height={512} />);
    expect(screen.getByTestId("dish-image-placeholder")).toBeTruthy();
  });

  it("renders an <img> when a valid src is provided", () => {
    render(
      <DishImage
        src="https://example.com/dish.jpg"
        alt="Biriyani"
        width={640}
        height={512}
      />,
    );
    const img = screen.getByAltText("Biriyani") as HTMLImageElement;
    expect(img.tagName).toBe("IMG");
    expect(img.getAttribute("src")).toContain("example.com/dish.jpg");
  });

  it("falls back to the placeholder when the image fails to load", () => {
    render(
      <DishImage
        src="https://example.com/broken.jpg"
        alt="Broken dish"
        width={640}
        height={512}
      />,
    );
    const img = screen.getByAltText("Broken dish");
    fireEvent.error(img);
    expect(screen.getByTestId("dish-image-placeholder")).toBeTruthy();
  });
});
