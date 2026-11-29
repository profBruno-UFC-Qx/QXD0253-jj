import type { Core } from '@strapi/strapi';

const AUTHENTICATED_PERMISSIONS = [
  'api::consuta.consuta.create',
  'api::consuta.consuta.find',
  'api::consuta.consuta.findOne',
  'api::consuta.consuta.delete',
  'api::tipos-imposto.tipos-imposto.find',
  'api::tipos-imposto.tipos-imposto.findOne',
];

export default {
  register(/* { strapi }: { strapi: Core.Strapi } */) {},

  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    const authRole = await strapi
      .query('plugin::users-permissions.role')
      .findOne({ where: { type: 'authenticated' } });

    if (!authRole) return;

    for (const action of AUTHENTICATED_PERMISSIONS) {
      const exists = await strapi
        .query('plugin::users-permissions.permission')
        .findOne({ where: { action, role: authRole.id } });

      if (!exists) {
        await strapi
          .query('plugin::users-permissions.permission')
          .create({ data: { action, role: authRole.id } });
      }
    }
  },
};
