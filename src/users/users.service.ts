import { ConflictException, Injectable, NotFoundException, NotImplementedException } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PrismaService } from '../prisma/prisma.service';
import { HashService } from '../hash/Hash.Service';
import { RedisService } from '../redis/redis.service';
import { RedisKeys } from '../utils/redis-key.until';

@Injectable()
export class UsersService {
  constructor(private readonly prisma : PrismaService,
    private readonly hasCode : HashService,
    private readonly redisService : RedisService
  ){}
public readonly userSafeSelect = {
   id: true,
      username: true,
      email: true,
      images_url: true,
      role: true,
      major: true,
      created_at: true,
  };
  async create(createUserDto: CreateUserDto) {

  // nhớ mã hóa lại cái pass
    if(await this.prisma.users.findFirst({where:{email:createUserDto.email}}) ){
      throw new ConflictException("Email Already Exitst")
    }
    const res = await  this.prisma.users.create({data:{
      email:createUserDto.email,
      images_url:createUserDto.avartar_url || null,
      pass : await this.hasCode.hashPassword(createUserDto.password),
      role:createUserDto.role,
      major:createUserDto.major,
      username:createUserDto.username
    },select:this.userSafeSelect})

    // Warm-up cache cho user vừa tạo
    await this.redisService.redisMaster.set(
      RedisKeys.UserProfile(res.email),
      JSON.stringify(res),
      'EX',
      3600
    );
    // Xóa cache danh sách tổng vì có thêm user mới
    await this.redisService.redisMaster.del(RedisKeys.AllUser);
    return res;
  }

   async findAll(){
    const cacheKey = RedisKeys.AllUser;
    return this.redisService.getOrSet(cacheKey,3000,async()=>{
          const userList = await this.prisma.users.findMany({select:this.userSafeSelect});
    if(!userList)
      throw new NotFoundException("Yea, Not have user yet")
    return userList;
    })
  }

  async findOne(email: string) {
  const cacheKey = RedisKeys.UserProfile(email);
  return this.redisService.getOrSet(cacheKey,3000,async()=>{
     const user = await this.prisma.users.findUnique({
    where: { email },
    select: this.userSafeSelect
  });
  
  if (!user) throw new NotFoundException("Không có user này đâu bé ơi");
  return user;
  })
}
  // 
  async updateUser(id: string, updateUserDto: UpdateUserDto) {
    const data: any = { ...updateUserDto };
    if (updateUserDto.avartar_url) {
         // ở đây thì nó sẽ tạo ra 1 trường "thừa" là avatar_url
      data.images_url = updateUserDto.avartar_url;
    }
    // việc mình xóa trường thừa ở đây, là để mình nhét data vào update ở dưới mà không có cản trở về mặt ts
    // đồn thời sẽ tiết kiệm ram khá nhiều 
    delete data.avartar_url;
    if (updateUserDto.password) {
    data.pass = await this.hasCode.hashPassword(updateUserDto.password);
    }
    delete data.password;
    // Xóa trường images nếu có (trường này dùng để upload file)
    delete data.images;
    // Xóa trường role để đảm bảo không bị thay đổi vai trò qua endpoint PATCH
    delete data.role;
    // Xóa trường email để đảm bảo không bị thay đổi email qua endpoint PATCH
    delete data.email;
    const res = await this.prisma.users.update({
      where: { id },
      data,
      select: this.userSafeSelect
    });

// 
    await this.redisService.redisMaster.del(RedisKeys.UserProfile(res.email));
    await this.redisService.redisMaster.del(RedisKeys.AllUser);
    return res;
  }

  async updateMyAccount(id: string, updateUserDto: UpdateUserDto) {
    return this.updateUser(id, updateUserDto);
  }
}
