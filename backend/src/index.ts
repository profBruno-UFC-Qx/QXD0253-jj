import type { Core } from "@strapi/strapi";

const AUTHENTICATED_PERMISSIONS = [
  "api::consuta.consuta.create",
  "api::consuta.consuta.find",
  "api::consuta.consuta.findOne",
  "api::consuta.consuta.delete",
  "api::tipos-imposto.tipos-imposto.find",
  "api::tipos-imposto.tipos-imposto.findOne",
  "api::faixa-imposto.faixa-imposto.find",
  "api::faixa-imposto.faixa-imposto.findOne",
];

const PUBLIC_PERMISSIONS = [
  "api::tipos-imposto.tipos-imposto.find",
  "api::tipos-imposto.tipos-imposto.findOne",
  "api::faixa-imposto.faixa-imposto.find",
  "api::faixa-imposto.faixa-imposto.findOne",
];

const ADMIN_PERMISSIONS = [
  ...AUTHENTICATED_PERMISSIONS,
  "plugin::users-permissions.user.me",
  "plugin::users-permissions.auth.changePassword",
  "plugin::users-permissions.role.find",
  "api::faixa-imposto.faixa-imposto.create",
  "api::faixa-imposto.faixa-imposto.update",
  "api::faixa-imposto.faixa-imposto.delete",
  "api::tipos-imposto.tipos-imposto.create",
  "api::tipos-imposto.tipos-imposto.update",
  "api::tipos-imposto.tipos-imposto.delete",
];

const FAIXAS_INSS_INICIAIS = [
  { faixaInicio: 0, faixaFim: 1621.0, aliquota: 0.075, parcelaDeduzir: 0 },
  {
    faixaInicio: 1621.01,
    faixaFim: 2902.84,
    aliquota: 0.09,
    parcelaDeduzir: 24.32,
  },
  {
    faixaInicio: 2902.85,
    faixaFim: 4354.27,
    aliquota: 0.12,
    parcelaDeduzir: 111.4,
  },
  {
    faixaInicio: 4354.28,
    faixaFim: 8475.55,
    aliquota: 0.14,
    parcelaDeduzir: 198.49,
  },
];

const FAIXAS_IRPF_INICIAIS = [
  { faixaInicio: 0, faixaFim: 2428.8, aliquota: 0, parcelaDeduzir: 0 },
  {
    faixaInicio: 2428.81,
    faixaFim: 2826.65,
    aliquota: 0.075,
    parcelaDeduzir: 182.16,
  },
  {
    faixaInicio: 2826.66,
    faixaFim: 3751.05,
    aliquota: 0.15,
    parcelaDeduzir: 394.16,
  },
  {
    faixaInicio: 3751.06,
    faixaFim: 4664.68,
    aliquota: 0.225,
    parcelaDeduzir: 675.49,
  },
  {
    faixaInicio: 4664.69,
    faixaFim: null,
    aliquota: 0.275,
    parcelaDeduzir: 908.73,
  },
];

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

async function garantirPermissoes(
  strapi: Core.Strapi,
  roleType: string,
  actions: string[],
): Promise<void> {
  const role = await strapi
    .query("plugin::users-permissions.role")
    .findOne({ where: { type: roleType } });

  if (!role) return;

  for (const action of actions) {
    const exists = await strapi
      .query("plugin::users-permissions.permission")
      .findOne({ where: { action, role: role.id } });

    if (!exists) {
      await strapi
        .query("plugin::users-permissions.permission")
        .create({ data: { action, role: role.id } });
    }
  }
}

async function garantirRoleAdmin(strapi: Core.Strapi): Promise<void> {
  const roleExistente = await strapi
    .query("plugin::users-permissions.role")
    .findOne({ where: { type: "administrador" } });

  if (!roleExistente) {
    await strapi.query("plugin::users-permissions.role").create({
      data: {
        name: "Administrador",
        description: "Gerencia faixas e alíquotas de impostos do Tributo Fácil",
        type: "administrador",
      },
    });
  }

  await garantirPermissoes(strapi, "administrador", ADMIN_PERMISSIONS);
}

const ADMIN_PADRAO = {
  username: "admin",
  email: "admin@admin",
  password: "adminadmin",
};

async function garantirUsuarioAdmin(strapi: Core.Strapi): Promise<void> {
  const adminRole = await strapi
    .query("plugin::users-permissions.role")
    .findOne({ where: { type: "administrador" } });

  if (!adminRole) return;

  const existente = await strapi
    .query("plugin::users-permissions.user")
    .findOne({
      where: {
        $or: [
          { email: ADMIN_PADRAO.email },
          { username: ADMIN_PADRAO.username },
        ],
      },
      populate: ["role"],
    });

  if (!existente) {
    const userService = strapi.plugin("users-permissions").service("user");
    const dados = await userService.ensureHashedPasswords({
      username: ADMIN_PADRAO.username,
      email: ADMIN_PADRAO.email,
      password: ADMIN_PADRAO.password,
      provider: "local",
      confirmed: true,
      blocked: false,
      role: adminRole.id,
      publishedAt: new Date(),
    });

    await strapi.query("plugin::users-permissions.user").create({
      data: dados,
    });
    return;
  }

  if (existente.role?.id !== adminRole.id || !existente.confirmed || existente.blocked) {
    await strapi.query("plugin::users-permissions.user").update({
      where: { id: existente.id },
      data: {
        role: adminRole.id,
        confirmed: true,
        blocked: false,
      },
    });
  }
}

async function seedFaixasImposto(strapi: Core.Strapi): Promise<void> {
  const faixaUid = "api::faixa-imposto.faixa-imposto" as never;
  const existentes = await strapi.documents(faixaUid).findMany({
    status: "published",
    limit: 1,
  });

  if (existentes.length > 0) return;

  const tipos = await strapi
    .documents("api::tipos-imposto.tipos-imposto")
    .findMany({
      status: "published",
    });

  let tipoInss = tipos.find((t) =>
    normalizarTexto(String(t.descricao ?? "")).includes("inss"),
  );
  if (!tipoInss) {
    tipoInss = await strapi
      .documents("api::tipos-imposto.tipos-imposto")
      .create({
        data: { descricao: "INSS" },
        status: "published",
      });
  }

  let tipoIrpf = tipos.find((t) => {
    const desc = normalizarTexto(String(t.descricao ?? ""));
    return desc.includes("irpf") || desc.includes("renda");
  });
  if (!tipoIrpf) {
    tipoIrpf = await strapi
      .documents("api::tipos-imposto.tipos-imposto")
      .create({
        data: { descricao: "IRPF" },
        status: "published",
      });
  }

  for (const faixa of FAIXAS_INSS_INICIAIS) {
    await strapi.documents(faixaUid).create({
      data: {
        ...faixa,
        anoVigencia: 2026,
        dataInicio: "2026-01-01",
        ativo: true,
        tipos_imposto: tipoInss.documentId,
      } as never,
      status: "published",
    });
  }

  for (const faixa of FAIXAS_IRPF_INICIAIS) {
    await strapi.documents(faixaUid).create({
      data: {
        ...faixa,
        anoVigencia: 2026,
        dataInicio: "2026-01-01",
        ativo: true,
        tipos_imposto: tipoIrpf.documentId,
      } as never,
      status: "published",
    });
  }
}

export default {
  register(/* { strapi }: { strapi: Core.Strapi } */) {},

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await garantirPermissoes(
      strapi,
      "authenticated",
      AUTHENTICATED_PERMISSIONS,
    );
    await garantirPermissoes(strapi, "public", PUBLIC_PERMISSIONS);
    await garantirRoleAdmin(strapi);
    await garantirUsuarioAdmin(strapi);
    await seedFaixasImposto(strapi);
  },
};
