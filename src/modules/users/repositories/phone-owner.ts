import { Model, Types } from 'mongoose';
import { phoneAliases } from '../../../common/utils/phone';
import { User } from '../schemas/user.schema';

/** Read stored aliases literally: schema query setters would normalize every
 * alias back to E.164 and miss legacy values. This query never changes data. */
export async function findPhoneOwner(
  model: Model<User>,
  phone: string,
  exceptUserId?: string,
): Promise<string | null> {
  const owner = await model.collection.findOne(
    {
      phone: { $in: phoneAliases(phone) },
      ...(exceptUserId
        ? { _id: { $ne: new Types.ObjectId(exceptUserId) } }
        : {}),
    },
    { projection: { _id: 1 } },
  );
  return owner ? owner._id.toString() : null;
}
