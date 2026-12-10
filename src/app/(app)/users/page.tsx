import { notFound } from "next/navigation";
import { Check, Minus, Plus } from "lucide-react";
import { createUserAction, updateUserAction } from "@/app/actions/crud";
import { ActionForm } from "@/components/ui/action-form";
import { Ltr, Person } from "@/components/ui/bits";
import { Field, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Submit } from "@/components/ui/submit";
import { Badge, Card, CardHeader, PageHeader, Table, Td, Th } from "@/components/ui/surface";
import { fmtDateTime } from "@/lib/format";
import { pageContext } from "@/lib/page-context";
import { PERMISSIONS, ROLE_PERMISSIONS, ROLES } from "@/lib/rbac";
import { allMemberships, listAudit, listUsers } from "@/services/data";

export const metadata = { title: "ניהול עובדים והרשאות" };

export default async function UsersPage() {
  const { actor, t: d } = await pageContext();
  if (!actor.permissions.has("user.manage")) notFound();
  const [users, members, log] = await Promise.all([listUsers(), allMemberships(), actor.permissions.has("audit.read") ? listAudit(40) : Promise.resolve([])]);
  const uname = new Map(users.map((u) => [u.id, u.name]));
  return (
    <>
      <PageHeader
        title={d.users.title}
        description={d.users.subtitle}
        actions={
          <Modal trigger={<><Plus className="size-4" />{d.users.new}</>} title={d.users.new} wide closeLabel={d.common.close}>
            <ActionForm action={createUserAction} className="flex flex-col gap-3.5" reset>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <Field label={d.fields.name} required><Input name="name" required dir="auto" /></Field>
                <Field label={d.fields.email} required><Input name="email" type="email" required dir="ltr" /></Field>
                <Field label={d.fields.jobTitle}><Input name="title" dir="auto" /></Field>
                <Field label={d.fields.phone}><Input name="phone" type="tel" dir="ltr" /></Field>
                <Field label={d.fields.role} required>
                  <Select name="role" defaultValue="analyst">{ROLES.filter((r) => r !== "admin" || actor.role === "admin").map((r) => <option key={r} value={r}>{d.roles[r]}</option>)}</Select>
                </Field>
                <Field label={d.fields.capacity}><Input name="weeklyCapacityHours" type="number" min={0} max={80} defaultValue={42} dir="ltr" /></Field>
                <Field label={d.fields.password} hint={d.users.passwordRule} required className="sm:col-span-2"><Input name="password" type="password" minLength={12} required autoComplete="new-password" dir="ltr" /></Field>
              </div>
              <div className="flex justify-end"><Submit>{d.common.create}</Submit></div>
            </ActionForm>
          </Modal>
        }
      />
      <Card>
        <Table>
          <thead>
            <tr>
              <Th>{d.fields.name}</Th>
              <Th>{d.fields.email}</Th>
              <Th>{d.fields.role}</Th>
              <Th>{d.fields.capacity}</Th>
              <Th>{d.fields.clients}</Th>
              <Th>{d.fields.mfa}</Th>
              <Th>{d.fields.lastLogin}</Th>
              <Th>{d.fields.status}</Th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const self = u.id === actor.id;
              const locked = self || (u.role === "admin" && actor.role !== "admin");
              return (
                <tr key={u.id} className="hover:bg-surface-2">
                  <Td><span className="flex flex-col"><Person name={u.name} /><span className="ms-8 text-xs text-muted">{u.title}</span></span></Td>
                  <Td><bdi className="text-[13px] text-muted">{u.email}</bdi></Td>
                  <Td>
                    {locked ? <span className="text-[13px]">{d.roles[u.role]}</span> : (
                      <ActionForm action={updateUserAction} className="flex items-center gap-1.5">
                        <input type="hidden" name="id" value={u.id} />
                        <Select name="role" defaultValue={u.role} className="h-8 w-44 text-[13px]" aria-label={d.fields.role}>{ROLES.filter((r) => r !== "admin" || actor.role === "admin").map((r) => <option key={r} value={r}>{d.roles[r]}</option>)}</Select>
                        <Submit size="sm" variant="secondary">{d.common.save}</Submit>
                      </ActionForm>
                    )}
                  </Td>
                  <Td>
                    <ActionForm action={updateUserAction} className="flex items-center gap-1.5">
                      <input type="hidden" name="id" value={u.id} />
                      <Input name="weeklyCapacityHours" type="number" min={0} max={80} defaultValue={u.weeklyCapacityHours} className="h-8 w-16" dir="ltr" aria-label={d.fields.capacity} />
                      <Submit size="sm" variant="ghost">{d.common.save}</Submit>
                    </ActionForm>
                  </Td>
                  <Td><Ltr>{members.filter((m) => m.userId === u.id).length}</Ltr></Td>
                  <Td>{u.mfaEnabled ? <Badge tone="success">{d.common.yes}</Badge> : <Badge tone="warning">{d.common.no}</Badge>}</Td>
                  <Td className="tabular text-xs text-muted">{fmtDateTime(u.lastLoginAt)}</Td>
                  <Td>
                    <span className="flex items-center gap-2">
                      <Badge tone={u.status === "active" ? "success" : "neutral"} dot>{d.enums.userStatus[u.status]}</Badge>
                      {!locked && (
                        <ActionForm action={updateUserAction}>
                          <input type="hidden" name="id" value={u.id} />
                          <input type="hidden" name="status" value={u.status === "active" ? "disabled" : "active"} />
                          <button className="text-xs text-primary hover:underline">{u.status === "active" ? d.users.disable : d.users.enable}</button>
                        </ActionForm>
                      )}
                    </span>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>

      <Card className="mt-5">
        <CardHeader title={d.users.matrix} description={d.users.matrixDesc} />
        <Table>
          <thead>
            <tr>
              <Th>{d.fields.role}</Th>
              {ROLES.map((r) => <Th key={r} className="text-center">{d.roles[r]}</Th>)}
            </tr>
          </thead>
          <tbody>
            {PERMISSIONS.map((p) => (
              <tr key={p}>
                <Td className="text-[13px]">{d.permissions[p]}</Td>
                {ROLES.map((r) => (
                  <Td key={r} className="text-center">
                    {ROLE_PERMISSIONS[r].has(p) ? <Check className="mx-auto size-4 text-success" aria-label={d.common.yes} /> : <Minus className="mx-auto size-4 text-faint" aria-label={d.common.no} />}
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      {log.length > 0 && (
        <Card className="mt-5">
          <CardHeader title={d.users.audit} description={d.users.auditDesc} />
          <Table>
            <thead><tr><Th>{d.fields.date}</Th><Th>{d.users.actor}</Th><Th>{d.users.action}</Th><Th>IP</Th></tr></thead>
            <tbody>
              {log.map((l) => (
                <tr key={l.id}>
                  <Td className="tabular text-xs">{fmtDateTime(l.createdAt)}</Td>
                  <Td className="text-[13px]">{l.actorUserId ? uname.get(l.actorUserId) ?? l.actorLabel : <bdi>{l.actorLabel}</bdi>}</Td>
                  <Td><bdi className="font-mono text-xs">{l.action}</bdi></Td>
                  <Td><bdi className="font-mono text-xs text-muted">{l.ip}</bdi></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
