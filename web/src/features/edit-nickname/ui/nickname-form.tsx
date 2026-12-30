// web/src/features/edit-nickname/ui/nickname-form.tsx
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { FormField, INPUT_BOX } from "@/components/ui/form-field";
import { pill } from "@/components/ui/pill";
import { checkNickname, NICKNAME_MAX, useMyProfile } from "@/entities/user";
import { nicknameErrorKey } from "../lib/nickname-error";
import { useUpdateNickname } from "../model/use-update-nickname";

export const NicknameForm = () => {
  const t = useTranslations("me");
  const { data: profile } = useMyProfile();
  const save = useUpdateNickname();
  const [value, setValue] = useState<string | null>(null);
  const current = value ?? profile?.nickname ?? "";
  const check = checkNickname(current);
  const dirty = check.ok && check.nickname !== profile?.nickname;
  const error = value !== null && !check.ok ? nicknameErrorKey(check.error) : save.error ? nicknameErrorKey(save.error) : null;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (check.ok && dirty) save.mutate(check.nickname, { onSuccess: () => setValue(null) });
      }}
    >
      <FormField label={t("nickname.label")} htmlFor="nickname" hint={t("nickname.hint")} error={error ? t(error) : undefined}>
        <input
          id="nickname"
          className={INPUT_BOX}
          value={current}
          maxLength={NICKNAME_MAX}
          autoComplete="nickname"
          aria-invalid={!!error}
          onChange={(e) => {
            setValue(e.target.value);
            if (save.isError) save.reset();
          }}
        />
      </FormField>
      <div className="mt-4 flex justify-end">
        <button type="submit" className={pill({ tone: "solid", size: "sm" })} disabled={!dirty || save.isPending}>
          {t("nickname.save")}
        </button>
      </div>
    </form>
  );
};
