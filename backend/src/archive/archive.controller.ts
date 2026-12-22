import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { AdminGuard } from '../guards/admin.guard';
import { AuthGuard } from '../guards/auth.guard';
import { ArchiveEntryEntity } from './archive-entry.entity';
import { ArchiveService } from './archive.service';
import { UserEntity } from '../user/user.entity';
import { CreateArchiveEntryDto } from './dto/create-archive-entry.dto';
import { UpdateArchiveEntryDto } from './dto/update-archive-entry.dto';

@Controller('archive')
@UseGuards(AuthGuard)
export class ArchiveController {
  constructor(private readonly archiveService: ArchiveService) {}

  @Get()
  async findAll() {
    const entries = await this.archiveService.findAll();
    return entries.map((entry) => this.visibleEntry(entry));
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const entry = await this.archiveService.findOne(id);
    return this.visibleEntry(entry);
  }

  @Post()
  @UseGuards(AdminGuard)
  @UsePipes(new ValidationPipe())
  create(@Body() dto: CreateArchiveEntryDto): Promise<ArchiveEntryEntity> {
    return this.archiveService.create(dto);
  }

  @Put(':id')
  @UseGuards(AdminGuard)
  @UsePipes(new ValidationPipe())
  async update(@Param('id') id: string, @Body() dto: UpdateArchiveEntryDto) {
    const entry = await this.archiveService.update(id, dto);
    return this.visibleEntry(entry);
  }

  private visibleEntry(entry: ArchiveEntryEntity) {
    const visibleUser = (user: UserEntity | null) =>
      user ? { id: user.id, username: user.username, image: user.image } : null;
    return {
      ...entry,
      firstPlaceUser: visibleUser(entry.firstPlaceUser),
      secondPlaceUser: visibleUser(entry.secondPlaceUser),
      thirdPlaceUser: visibleUser(entry.thirdPlaceUser),
    };
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  remove(@Param('id') id: string): Promise<void> {
    return this.archiveService.remove(id);
  }
}
