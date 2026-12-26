import { canManageUserRole, Permission, ROLE_PERMISSIONS } from "@/lib/permissions";
import { toCsv } from "@/lib/utils";

test("Kepala IT cannot assign or manage a role with stronger permissions", () => {
  const kepala = ROLE_PERMISSIONS.KEPALA_IT;
  expect(canManageUserRole(kepala, ROLE_PERMISSIONS.SUPER_ADMIN, "SUPER_ADMIN")).toBe(false);
  expect(canManageUserRole(kepala, ROLE_PERMISSIONS.STAF_IT, "STAF_IT")).toBe(false);
  expect(canManageUserRole(kepala, kepala, "KEPALA_IT")).toBe(true);
  expect(canManageUserRole(ROLE_PERMISSIONS.ADMIN_IT, ROLE_PERMISSIONS.SUPER_ADMIN, "SUPER_ADMIN")).toBe(true);
  expect(kepala).not.toContain(Permission.SYSTEM_ADMIN);
});

test("CSV treats user-supplied formulas as text while keeping numbers", () => {
  const csv = toCsv([
    { name: '=HYPERLINK("https://example.test")', amount: -42 },
    { name: "  +SUM(1,2)", amount: 0 },
    { name: "@cmd", amount: 9 }
  ], [["name", "Name"], ["amount", "Amount"]]);
  expect(csv).toContain(`"'=HYPERLINK(""https://example.test"")"`);
  expect(csv).toContain(`"'  +SUM(1,2)"`);
  expect(csv).toContain(`"'@cmd"`);
  expect(csv).toContain('"-42"');
});
