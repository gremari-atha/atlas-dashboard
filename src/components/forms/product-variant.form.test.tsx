// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProductVariant } from "@/services/product.service";
import { ProductForm } from "./product.form";
import { ProductVariantForm } from "./product-variant.form";

// Use native select controls to exercise the form state and submission without
// relying on Radix pointer/layout APIs that jsdom does not implement.
vi.mock("@/components/ui/select", () => ({
  Select: ({
    name,
    value,
    onValueChange,
    children,
  }: {
    name: string;
    value: string;
    onValueChange: (value: string) => void;
    children: ReactNode;
  }) => (
    <select
      id={name}
      name={name}
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
    >
      {children}
    </select>
  ),
  SelectContent: ({ children }: { children: ReactNode }) => children,
  SelectGroup: ({ children }: { children: ReactNode }) => children,
  SelectItem: (props: ComponentProps<"option">) => <option {...props} />,
  SelectTrigger: () => null,
  SelectValue: () => null,
}));

afterEach(cleanup);

const variant: ProductVariant = {
  id: "1",
  product_id: "1",
  name: "Premium",
  base_price: "10000",
  duration: 1,
  duration_unit: "day",
  interval: 1,
  interval_unit: "hour",
  cooldown: 1,
  cooldown_unit: "second",
  account_fill_method: "round-robin",
};

describe("product variant fill method", () => {
  it("defaults new variants to fill-first", () => {
    render(<ProductVariantForm onSubmit={vi.fn()} isPending={false} />);
    expect(
      (
        screen.getByRole("combobox", {
          name: "Metode isi akun",
        }) as HTMLSelectElement
      ).value,
    ).toBe("fill-first");
  });

  it("loads and submits the saved method when editing", async () => {
    const onSubmit = vi.fn();
    render(
      <ProductVariantForm
        initialData={variant}
        onSubmit={onSubmit}
        isPending={false}
        submitButtonText="Simpan"
      />,
    );
    const select = screen.getByRole("combobox", { name: "Metode isi akun" });
    expect((select as HTMLSelectElement).value).toBe("round-robin");
    fireEvent.change(select, { target: { value: "fill-first" } });
    const form = screen.getByRole("button", { name: "Simpan" }).closest("form");
    if (!form) throw new Error("Variant form not found");
    fireEvent.submit(form);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      account_fill_method: "fill-first",
    });
  });

  it("includes the chosen method when creating a product with variants", async () => {
    const onSubmit = vi.fn();
    render(
      <ProductForm
        initialData={{ id: "1", name: "Product", variants: [variant] }}
        onSubmit={onSubmit}
        isPending={false}
        submitButtonText="Buat"
      />,
    );
    const form = screen.getByRole("button", { name: "Buat" }).closest("form");
    if (!form) throw new Error("Product form not found");
    fireEvent.submit(form);
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0][0].variants[0]).toMatchObject({
      account_fill_method: "round-robin",
    });
  });

  it("defaults every added variant to fill-first", () => {
    render(<ProductForm onSubmit={vi.fn()} isPending={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Tambah Varian" }));
    const selects = screen.getAllByRole("combobox", {
      name: "Metode isi akun",
    });
    expect(selects).toHaveLength(2);
    for (const select of selects) {
      expect((select as HTMLSelectElement).value).toBe("fill-first");
    }
  });
});
