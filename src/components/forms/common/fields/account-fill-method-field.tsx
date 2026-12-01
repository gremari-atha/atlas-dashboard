import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useFieldContext } from "@/hooks/form.hook";
import type { AccountFillMethod } from "@/types/account-fill-method";
import { AccountFillMethodSchema } from "@/types/account-fill-method";
import { ErrorDisplay } from "../error-display";

export function AccountFillMethodField() {
  const field = useFieldContext<AccountFillMethod>();
  const invalid = field.state.meta.errors.length > 0;

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={field.name}>Metode isi akun</FieldLabel>
      <Select
        name={field.name}
        value={field.state.value}
        onValueChange={(value) =>
          field.handleChange(AccountFillMethodSchema.parse(value))
        }
      >
        <SelectTrigger
          id={field.name}
          className="w-full"
          aria-invalid={invalid}
          aria-describedby={`${field.name}-description`}
          onBlur={field.handleBlur}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="fill-first">Fill-first</SelectItem>
            <SelectItem value="round-robin">Round-robin</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
      <FieldDescription id={`${field.name}-description`}>
        {field.state.value === "round-robin"
          ? "Dahulukan akun dengan jumlah user aktif paling sedikit."
          : "Isi akun yang sudah terpakai sebelum memakai akun kosong."}
      </FieldDescription>
      <ErrorDisplay errors={field.state.meta.errors} />
    </Field>
  );
}
