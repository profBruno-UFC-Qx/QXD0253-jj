/**
 * consuta controller
 */

import { factories } from "@strapi/strapi";

const SAFE_POPULATE = {
  tipos_imposto: true,
  usuario: {
    fields: ["username", "email"],
  },
} as never;

type ConsultaComUsuario = {
  documentId: string;
  usuario?: { documentId?: string; id?: number } | null;
};

export default factories.createCoreController(
  "api::consuta.consuta",
  ({ strapi }) => ({
    async create(ctx) {
      const user = ctx.state.user;
      if (!user) {
        return ctx.unauthorized("Faça login para salvar uma consulta.");
      }

      const body = (ctx.request.body?.data ?? {}) as Record<string, unknown>;
      const salarioBruto = Number(body.salarioBruto);

      if (
        body.salarioBruto === undefined ||
        body.salarioBruto === null ||
        Number.isNaN(salarioBruto) ||
        salarioBruto < 0
      ) {
        return ctx.badRequest("Informe um salário bruto válido.");
      }

      const data: Record<string, unknown> = {
        salarioBruto,
        resultado_consulta: body.resultado_consulta,
        valorDependentes: body.valorDependentes ?? 0,
        outrasDeducoes: body.outrasDeducoes ?? 0,
        valorImposto: body.valorImposto ?? 0,
        usuario: user.documentId,
      };

      if (body.tipos_imposto) {
        data.tipos_imposto = body.tipos_imposto;
      }

      const entry = await strapi.documents("api::consuta.consuta").create({
        data: data as never,
        status: "published",
        populate: SAFE_POPULATE,
      });

      return { data: entry, meta: {} };
    },

    async find(ctx) {
      const user = ctx.state.user;
      if (!user) {
        return ctx.unauthorized("Faça login para consultar o histórico.");
      }

      const entries = await strapi.documents("api::consuta.consuta").findMany({
        filters: {
          usuario: { documentId: user.documentId },
        },
        populate: SAFE_POPULATE,
        sort: { createdAt: "desc" },
        status: "published",
      });

      return {
        data: entries,
        meta: {
          pagination: {
            page: 1,
            pageSize: entries.length,
            pageCount: 1,
            total: entries.length,
          },
        },
      };
    },

    async findOne(ctx) {
      const user = ctx.state.user;
      if (!user) {
        return ctx.unauthorized("Faça login para visualizar esta consulta.");
      }

      const documentId = ctx.params.id;
      const entry = await strapi.documents("api::consuta.consuta").findOne({
        documentId,
        populate: SAFE_POPULATE,
        status: "published",
      });

      if (!entry) {
        return ctx.notFound("Consulta não encontrada.");
      }

      const dono = (entry as ConsultaComUsuario).usuario;
      if (dono?.documentId !== user.documentId && dono?.id !== user.id) {
        return ctx.forbidden(
          "Você não tem permissão para acessar esta consulta.",
        );
      }

      return { data: entry, meta: {} };
    },

    async delete(ctx) {
      const user = ctx.state.user;
      if (!user) {
        return ctx.unauthorized("Faça login para apagar uma consulta.");
      }

      const documentId = ctx.params.id;
      const existing = await strapi.documents("api::consuta.consuta").findOne({
        documentId,
        populate: SAFE_POPULATE,
        status: "published",
      });

      if (!existing) {
        return ctx.notFound("Consulta não encontrada.");
      }

      const dono = (existing as ConsultaComUsuario).usuario;
      if (dono?.documentId !== user.documentId && dono?.id !== user.id) {
        return ctx.forbidden(
          "Você não tem permissão para apagar esta consulta.",
        );
      }

      await strapi.documents("api::consuta.consuta").delete({ documentId });
      ctx.status = 204;
    },
  }),
);
