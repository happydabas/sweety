// @vitest-environment jsdom
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Form } from "../client/components";
afterEach(cleanup);
it("keeps incorrect values out of the save handler", () => {
  const save = vi.fn();
  render(<Form entry={{}} today="2026-12-31" onSave={save} close={() => {}} />);
  for (const value of ["", "601", "92.5"]) {
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value } });
    fireEvent.click(screen.getByText("Save reading"));
    expect(screen.getByRole("alert").textContent).toBeTruthy();
  }
  expect(save).not.toHaveBeenCalled();
});
it("saves a numeric reading and shows duplicate-slot feedback", async () => {
  const save = vi.fn().mockRejectedValue(new Error("Duplicate reading"));
  render(
    <Form
      entry={{ slot: 2 }}
      today="2026-12-31"
      onSave={save}
      close={() => {}}
    />,
  );
  fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "98" } });
  fireEvent.click(screen.getByText("Save reading"));
  expect(save).toHaveBeenCalledWith({ slot: 2, day: "2026-12-31", value: 98 });
  expect(await screen.findByRole("alert")).toBeTruthy();
});
