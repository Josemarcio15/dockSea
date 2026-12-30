package db

import (
	"fmt"
	"time"
)

type ContainerConfig struct {
	ID            string    `json:"id"`
	Name          string    `json:"name"`
	ProfileID     string    `json:"profileId"`
	Image         string    `json:"image"`
	ContainerName string    `json:"containerName"`
	Ports         *string   `json:"ports"`
	Env           *string   `json:"env"`
	Volumes       *string   `json:"volumes"`
	Network       *string   `json:"network"`
	RestartPolicy string    `json:"restartPolicy"`
	ProjectName   string    `json:"projectName"`
	Description   *string   `json:"description"`
	CreatedAt     time.Time `json:"createdAt"`
	UpdatedAt     time.Time `json:"updatedAt"`
	Command       *string   `json:"command"`
	GroupID       *string   `json:"groupId"`
}

type ContainerGroup struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	ProfileID string    `json:"profileId"`
	CreatedAt time.Time `json:"createdAt"`
}

func (d *DB) ListContainerConfigs(profileID string) ([]ContainerConfig, error) {
	if profileID == "" {
		p, _ := d.GetActiveProfile()
		if p != nil {
			profileID = p.ID
		} else {
			profileID = "default"
		}
	}
	rows, err := d.conn.Query(`SELECT id,name,profile_id,image,container_name,ports,env,volumes,network,restart_policy,project_name,description,created_at,updated_at,command,group_id FROM container_configs WHERE profile_id = ? ORDER BY name ASC`, profileID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var items []ContainerConfig
	for rows.Next() {
		var item ContainerConfig
		if err := rows.Scan(&item.ID, &item.Name, &item.ProfileID, &item.Image, &item.ContainerName, &item.Ports, &item.Env, &item.Volumes, &item.Network, &item.RestartPolicy, &item.ProjectName, &item.Description, &item.CreatedAt, &item.UpdatedAt, &item.Command, &item.GroupID); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

func (d *DB) SaveContainerConfig(item ContainerConfig) error {
	if item.Name == "" || item.Image == "" {
		return fmt.Errorf("nome e imagem são obrigatórios")
	}
	if item.ProfileID == "" {
		p, _ := d.GetActiveProfile()
		if p != nil {
			item.ProfileID = p.ID
		} else {
			item.ProfileID = "default"
		}
	}
	if item.ID == "" {
		item.ID = fmt.Sprintf("cfg-%d", time.Now().UnixNano())
	}
	now := time.Now().UTC()
	_, err := d.conn.Exec(`INSERT INTO container_configs (id,name,profile_id,image,container_name,ports,env,volumes,network,restart_policy,project_name,description,created_at,updated_at,command,group_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,profile_id=excluded.profile_id,image=excluded.image,container_name=excluded.container_name,ports=excluded.ports,env=excluded.env,volumes=excluded.volumes,network=excluded.network,restart_policy=excluded.restart_policy,project_name=excluded.project_name,description=excluded.description,updated_at=excluded.updated_at,command=excluded.command,group_id=COALESCE(excluded.group_id, container_configs.group_id)`, item.ID, item.Name, item.ProfileID, item.Image, item.ContainerName, item.Ports, item.Env, item.Volumes, item.Network, item.RestartPolicy, item.ProjectName, item.Description, now, now, item.Command, item.GroupID)
	return err
}

func (d *DB) DeleteContainerConfig(id string) error {
	if id == "" {
		return fmt.Errorf("id inválido")
	}
	_, err := d.conn.Exec(`DELETE FROM container_configs WHERE id = ?`, id)
	return err
}

func (d *DB) ListContainerGroups(profileID string) ([]ContainerGroup, error) {
	if profileID == "" {
		p, _ := d.GetActiveProfile()
		if p != nil {
			profileID = p.ID
		} else {
			profileID = "default"
		}
	}
	rows, err := d.conn.Query(`SELECT id,name,profile_id,created_at FROM container_profile_groups WHERE profile_id = ? ORDER BY name ASC`, profileID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var items []ContainerGroup
	for rows.Next() {
		var item ContainerGroup
		if err := rows.Scan(&item.ID, &item.Name, &item.ProfileID, &item.CreatedAt); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

func (d *DB) SaveContainerGroup(item ContainerGroup) (ContainerGroup, error) {
	if item.Name == "" {
		return item, fmt.Errorf("nome do grupo é obrigatório")
	}
	if item.ProfileID == "" {
		p, _ := d.GetActiveProfile()
		if p != nil {
			item.ProfileID = p.ID
		} else {
			item.ProfileID = "default"
		}
	}
	if item.ID == "" {
		item.ID = fmt.Sprintf("grp-%d", time.Now().UnixNano())
	}
	if item.CreatedAt.IsZero() {
		item.CreatedAt = time.Now().UTC()
	}
	_, err := d.conn.Exec(`INSERT INTO container_profile_groups (id,name,profile_id,created_at) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name`, item.ID, item.Name, item.ProfileID, item.CreatedAt)
	return item, err
}

func (d *DB) DeleteContainerGroup(id string) error {
	if id == "" {
		return fmt.Errorf("id inválido")
	}
	tx, err := d.conn.Begin()
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	if _, err := tx.Exec(`UPDATE container_configs SET group_id = NULL WHERE group_id = ?`, id); err != nil {
		return err
	}
	if _, err := tx.Exec(`DELETE FROM container_profile_groups WHERE id = ?`, id); err != nil {
		return err
	}
	return tx.Commit()
}

func (d *DB) SetContainerGroupMembers(groupID string, configIDs []string) error {
	if groupID == "" {
		return fmt.Errorf("id do grupo inválido")
	}
	tx, err := d.conn.Begin()
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback() }()

	if _, err := tx.Exec(`UPDATE container_configs SET group_id = NULL WHERE group_id = ?`, groupID); err != nil {
		return err
	}
	for _, cfgID := range configIDs {
		if cfgID == "" {
			continue
		}
		if _, err := tx.Exec(`UPDATE container_configs SET group_id = ? WHERE id = ?`, groupID, cfgID); err != nil {
			return err
		}
	}
	return tx.Commit()
}
