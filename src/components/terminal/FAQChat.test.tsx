import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { FAQChat } from "./FAQChat";

describe("FAQChat", () => {
  it("renders the help button", () => {
    render(<FAQChat speech="Hello" />);
    expect(screen.getByRole("button", { name: /Help \/ FAQ/ })).toBeInTheDocument();
  });

  it("toggles the FAQ panel open and closed", () => {
    render(<FAQChat speech="Hello" />);
    const button = screen.getByRole("button", { name: /Help \/ FAQ/ });
    fireEvent.click(button);
    expect(screen.getByRole("heading", { name: /Comet FAQ/ })).toBeInTheDocument();
    fireEvent.click(button);
    expect(screen.queryByRole("heading", { name: /Comet FAQ/ })).not.toBeInTheDocument();
  });

  it("shows the FAQ panel when opened", () => {
    render(<FAQChat speech="Hello" />);
    fireEvent.click(screen.getByRole("button", { name: /Help \/ FAQ/ }));
    expect(screen.getByRole("heading", { name: /Comet FAQ/ })).toBeInTheDocument();
    expect(screen.getByText(/Quick questions:/i)).toBeInTheDocument();
  });
});