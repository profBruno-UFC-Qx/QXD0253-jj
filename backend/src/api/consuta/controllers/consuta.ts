/**
 * consuta controller
 */

import { factories } from '@strapi/strapi';

export default factories.createCoreController(
  'api::consuta.consuta',
  ({ strapi }) => ({
    async create(ctx) {
      const user = ctx.state.user;
      if (!user) {
        return ctx.unauthorized('Faça login para salvar uma consulta.');
      }

      const body = (ctx.request.body?.data ?? {}) as Record<string, unknown>;
      const data: Record<string, unknown> = {
        salarioBruto: body.salarioBruto,
        resultado_consulta: body.resultado_consulta,
        valorDependentes: body.valorDependentes,
        outrasDeducoes: body.outrasDeducoes,
        valorImposto: body.valorImposto,
        usuario: user.documentId,
      };

      if (body.tipos_imposto) {
        data.tipos_imposto = body.tipos_imposto;
      }

      const entry = await strapi.documents('api::consuta.consuta').create({
        data: data as never,
        status: 'published',
        populate: ['tipos_imposto', 'usuario'],
      });

      return { data: entry, meta: {} };
    },

    async find(ctx) {
      const user = ctx.state.user;
      if (!user) {
        return super.find(ctx);
      }

      const entries = await strapi.documents('api::consuta.consuta').findMany({
        filters: {
          usuario: { documentId: user.documentId },
        },
        populate: ['tipos_imposto', 'usuario'],
        sort: { createdAt: 'desc' },
        status: 'published',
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

    async delete(ctx) {
      const user = ctx.state.user;
      if (!user) {
        return ctx.unauthorized('Faça login para apagar uma consulta.');
      }

      const documentId = ctx.params.id;
      const existing = await strapi.documents('api::consuta.consuta').findOne({
        documentId,
        populate: ['usuario'],
        status: 'published',
      });

      if (!existing) {
        return ctx.notFound('Consulta não encontrada.');
      }

      const dono = existing.usuario as { documentId?: string; id?: number } | null;
      if (dono?.documentId !== user.documentId && dono?.id !== user.id) {
        return ctx.forbidden('Você não tem permissão para apagar esta consulta.');
      }

      await strapi.documents('api::consuta.consuta').delete({ documentId });
      ctx.status = 204;
    },
  }),
);
