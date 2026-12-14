import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { projectFilterFields } from "./filterFields";

const OPTIONAL = [
  "custom_business_unit",
  "custom_industry",
  "custom_account_manager_",
];
const names = (hasField: (fieldname: string) => boolean) =>
  projectFilterFields(hasField).map((field) => field.name);

describe("projectFilterFields", () => {
  it("offers every field, in order, where the site has the optional ones", () => {
    expect(names(() => true)).toEqual([
      "name",
      "custom_project_manager",
      "custom_business_unit",
      "project_type",
      "custom_billing_type",
      "custom_industry",
      "customer",
      "custom_engineering_manager",
      "custom_account_manager_",
      "custom_host",
      "delivery_accelerators",
      "tag",
    ]);
  });

  it("leaves out the optional fields the site lacks", () => {
    const fields = names(() => false);
    for (const name of OPTIONAL) expect(fields).not.toContain(name);
    expect(fields).toContain("custom_project_manager");
    expect(fields).toContain("customer");
  });

  it("gates each optional field on its own", () => {
    const fields = names((fieldname) => fieldname === "custom_industry");
    expect(fields).toContain("custom_industry");
    expect(fields).not.toContain("custom_business_unit");
    expect(fields).not.toContain("custom_account_manager_");
  });

  describe("by default, from boot data", () => {
    let saved: Boot | undefined;
    beforeEach(() => {
      saved = window.boot;
    });
    afterEach(() => {
      window.boot = saved;
    });

    it("reads optional_project_fields", () => {
      window.boot = {
        sitename: "test",
        optional_project_fields: {
          custom_business_unit: true,
          custom_industry: false,
        },
      };
      const fields = projectFilterFields().map((field) => field.name);
      expect(fields).toContain("custom_business_unit");
      expect(fields).not.toContain("custom_industry");
      expect(fields).not.toContain("custom_account_manager_");
    });
  });
});
